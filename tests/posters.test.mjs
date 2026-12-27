import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import vm from "node:vm";
import worker from "../worker/poster-worker.mjs";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const origin = "https://neilc720.github.io";
const stem = "aValidExampleImagePath00001";

test("the IMDb Top 100 and every Top 50 draw without repeats and resolve posters by ID", async () => {
  const context = vm.createContext({
    Date: { now: () => Date.parse("2026-12-27"), parse: Date.parse },
    Image: class { decode() { return Promise.resolve(); } },
  });
  vm.runInContext(read("watchlist.js"), context);
  vm.runInContext(read("posters.js"), context);
  vm.runInContext(read("catalog/charts.js"), context);
  const { imdbTop100, genreLists, chartMovies, drawFilm, PosterCatalog } = vm.runInContext(
    "({ imdbTop100, genreLists, chartMovies, drawFilm, PosterCatalog })", context,
  );
  assert.equal(chartMovies[imdbTop100[0]][0], "The Shawshank Redemption");
  assert.equal(chartMovies[imdbTop100[99]][0], "The Apartment");
  assert.equal(Object.keys(genreLists).length, 22);
  const animation = new Set(genreLists.Animation);
  assert.ok(animation.has(129)); // Spirited Away
  for (const [genre, ids] of Object.entries(genreLists)) {
    if (genre !== "Animation") assert.ok(ids.every(id => !animation.has(id)), genre);
  }
  const regions = ["Arab Movies", "East Asian Movies", "Indian Movies"];
  assert.equal(new Set(regions.flatMap(name => genreLists[name])).size, 150);
  assert.ok(genreLists["Arab Movies"].includes(517814)); // Capernaum
  assert.ok(genreLists["Indian Movies"].includes(20453)); // 3 Idiots
  const eastAsian = new Set(genreLists["East Asian Movies"]);
  assert.ok(eastAsian.has(496243)); // Parasite
  assert.ok(eastAsian.has(158445)); // Miracle in Cell No. 7 (South Korea, 2013)
  assert.ok(!eastAsian.has(637920)); // Miracle in Cell No. 7 (Turkey, 2019)
  assert.ok(!eastAsian.has(21334)); // Children of Heaven
  assert.ok(!eastAsian.has(1422)); // The Departed
  for (const [list, ids] of Object.entries({ "IMDb Top 100": imdbTop100, ...genreLists })) {
    const expected = list === "IMDb Top 100" ? 100 : 50;
    assert.equal(ids.length, expected, list);
    assert.equal(new Set(ids).size, expected, list);
    const films = ids.map(tmdbId => {
      const [name, year] = chartMovies[tmdbId];
      return { name, year, tmdbId };
    });
    const picked = new Set();
    const urls = new Set();
    for (let i = 0; i < films.length; i++) {
      const film = drawFilm(films, picked);
      assert.equal(picked.size, i + 1);
      assert.ok(film.name);
      assert.match(film.year, /^\d{4}$/);
      const url = await PosterCatalog.posterFor(film);
      assert.match(url, /^https:\/\/image\.tmdb\.org\/t\/p\/w342\/[a-zA-Z0-9]+\.jpg$/);
      urls.add(url);
    }
    assert.equal(urls.size, expected, list);
    drawFilm(films, picked);
    assert.equal(picked.size, 1);
  }
});

test("the real catalog resolves remakes separately and fetches each bucket once", async () => {
  const scripts = [];
  const context = vm.createContext({
    Date: { now: () => Date.parse("2026-12-27"), parse: Date.parse },
    Image: class { decode() { return Promise.resolve(); } },
    clearTimeout, setTimeout,
    document: {
      createElement: () => ({ remove() {} }),
      head: { append(script) {
        scripts.push(script.src);
        vm.runInContext(read(script.src), context);
        script.onload();
      } },
    },
  });
  const api = vm.runInContext(read("posters.js") + "\nPosterCatalog", context);
  const find = (name, year) => api.posterFor({ name, year });
  const older = await find("Dune", "1984");
  const newer = await find("Dune", "2021");
  assert.match(older, /^https:\/\/image\.tmdb\.org\/t\/p\/w342\//);
  assert.ok(newer && newer !== older);
  assert.equal(await find("DUNE!", "2021"), newer);
  assert.equal(scripts.length, 2);
  assert.equal(await find("Dune", ""), null);
  assert.equal(await find("Dune", "1890"), null);
  assert.ok(await find("七人の侍", "1954"));
});

function service() {
  const db = new DatabaseSync(":memory:");
  db.exec(read("worker/migrations/0001_posters.sql"));
  const limiter = { limit: async () => ({ success: true }) };
  const env = {
    DB: { prepare(sql) {
      const statement = db.prepare(sql);
      return { bind: (...args) => ({
        first: () => statement.get(...args),
        run: () => statement.run(...args),
      }) };
    } },
    REQUESTS: limiter, SEARCHES: limiter, TMDB_READ_TOKEN: "test", ALLOWED_ORIGIN: origin,
  };
  const request = (title, year = "2001", site = origin) => {
    const body = JSON.stringify({ title, year });
    return worker.fetch(new Request("https://local.test/poster", {
      method: "POST", body, headers: {
        "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(body)), Origin: site,
      },
    }), env);
  };
  return { db, env, request };
}

test("repeated searches hit SQLite, expired records refresh and are cleaned", async t => {
  const { db, env, request } = service();
  const search = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.headers.Authorization, "Bearer test");
    assert.equal(url.searchParams.get("query"), "Example");
    return Response.json({ results: [
      { media_type: "movie", title: "Example", release_date: "1999-06-01", poster_path: "/ignored.jpg" },
      { media_type: "tv", name: "Example", first_air_date: "2001-06-01", poster_path: "/" + stem + ".jpg" },
    ] });
  });
  assert.equal((await (await request("Example")).json()).poster, stem);
  assert.equal((await (await request("EXAMPLE")).json()).poster, stem);
  assert.equal(search.mock.callCount(), 1);
  db.exec("UPDATE posters SET expires = 0");
  await request("Example");
  assert.equal(search.mock.callCount(), 2);
  db.exec("UPDATE posters SET expires = 0");
  await worker.scheduled({}, env);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM posters").get().n, 0);
  db.close();
});

test("refuse invalid calls, leave ambiguous titles unillustrated, retry outages", async t => {
  const { db, request } = service();
  const film = { media_type: "movie", title: "Same", release_date: "2001-08-01", poster_path: "/" + stem + ".jpg" };
  const search = t.mock.method(globalThis, "fetch", async url =>
    url.searchParams.get("query") === "Same"
      ? Response.json({ results: [film, film] })
      : new Response(null, { status: 429 }));
  assert.equal((await request("Same", "2001", "https://unknown.test")).status, 403);
  assert.equal((await request("Same", "")).status, 400);
  assert.equal(search.mock.callCount(), 0);
  for (let i = 0; i < 2; i++) assert.equal((await (await request("Same")).json()).poster, null);
  assert.equal(search.mock.callCount(), 1);
  for (let i = 0; i < 2; i++) assert.equal((await request("Retry")).status, 429);
  assert.equal(search.mock.callCount(), 3);
  db.close();
});
