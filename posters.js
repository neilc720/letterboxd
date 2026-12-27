"use strict";

// Set to a deployed Worker URL to enable shared lookups for catalog misses.
// Credentials belong in Cloudflare secrets. The static catalog works on its own.
const posterEndpoint = "";

const PosterCatalog = (() => {
  const loaded = new Map();
  const pending = new Map();
  const resolving = new WeakMap();
  const validStem = /^[a-zA-Z0-9]{12,64}$/;

  function keyFor(film) {
    if (!film || !/^\d{4}$/.test(film.year)) return "";
    const title = film.name.toLowerCase().replaceAll("&", "and")
      .normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");
    return title ? film.year + ":" + title : "";
  }

  // Catalog files contain only public title/year keys and poster path stems.
  // Loading as scripts also works when the site is opened from disk.
  function lookup(key) {
    let index = 0;
    for (const c of key) index = (index * 31 + c.codePointAt(0)) % 128;
    if (!pending.has(index)) {
      const request = new Promise(resolve => {
        const script = document.createElement("script");
        script.src = "catalog/" + index + ".js";
        const finish = () => {
          clearTimeout(timeout);
          script.remove();
          if (!loaded.has(index)) pending.delete(index);
          resolve(loaded.get(index));
        };
        const timeout = setTimeout(finish, 6000);
        script.onload = script.onerror = finish;
        document.head.append(script);
      });
      pending.set(index, request);
    }
    return pending.get(index).then(group => group?.[key]);
  }

  function register(index, date, records) {
    // Expire stale entries, including cached scripts left over from an old build.
    if (Date.now() < Date.parse(date) + 165 * 86400000) loaded.set(index, records);
  }

  async function remote(film) {
    if (!posterEndpoint || film.name.length > 240) return null;
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 5500);
    try {
      const response = await fetch(posterEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        body: JSON.stringify({ title: film.name, year: film.year }),
        signal: abort.signal,
      });
      if (!response.ok) throw new Error("Poster service unavailable");
      return (await response.json()).poster;
    } finally {
      clearTimeout(timer);
    }
  }

  function loadImage(stem) {
    if (typeof stem !== "string" || !validStem.test(stem)) return null;
    const image = new Image();
    image.referrerPolicy = "no-referrer";
    image.src = "https://image.tmdb.org/t/p/w342/" + stem + ".jpg";
    return image.decode().then(() => image.src);
  }

  async function resolve(film, key) {
    const stem = loaded.get("charts")?.[film.tmdbId] || await lookup(key);
    if (stem) {
      try { return await loadImage(stem); }
      catch (err) {
        if (!posterEndpoint) throw err;
      }
    }
    return loadImage(await remote(film));
  }

  function posterFor(film) {
    const key = keyFor(film);
    if (!key) return Promise.resolve(null);
    if (!resolving.has(film)) {
      resolving.set(film, resolve(film, key).catch(() => {
        // A temporary network failure must not permanently disable this card.
        resolving.delete(film);
        return null;
      }));
    }
    return resolving.get(film);
  }

  return { register, posterFor };
})();
