"use strict";

// The export uses CSV quoting, including doubled quotes and occasional newlines.
function readRows(source) {
  const rows = [];
  const csv = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  let row = [], field = "", quoted = false, closed = false;
  const invalid = () => new Error("The CSV contains a broken quoted field. Try the original watchlist.csv.");
  for (let i = 0; i <= csv.length; i++) {
    const ch = csv[i] ?? "\n";
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (csv[i + 1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (ch === "," || ch === "\n") {
      row.push(field.trim());
      field = "";
      closed = false;
      if (ch === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else if (ch === '"') {
      if (closed || field.trim()) throw invalid();
      quoted = true;
      field = "";
    } else if (closed && !/\s/.test(ch)) throw invalid();
    else field += ch;
  }
  if (quoted) throw invalid();
  return rows;
}

function filmLink(value) {
  // Only retain Letterboxd film links, never arbitrary links supplied by a CSV.
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.port || url.username || url.password) return "";
    if (url.hostname === "boxd.it" && /^\/[a-z0-9]+\/?$/i.test(url.pathname)) {
      return "https://boxd.it" + url.pathname.replace(/\/$/, "");
    }
    if (["letterboxd.com", "www.letterboxd.com"].includes(url.hostname) && /^\/film\/[^/]+\/?$/.test(url.pathname)) {
      return "https://letterboxd.com" + url.pathname.replace(/\/?$/, "/");
    }
  } catch { /* A title without a usable link can still be picked. */ }
  return "";
}

function parseWatchlist(source) {
  const [header, ...rows] = readRows(source);
  const fields = header?.map(s => s.toLowerCase()) ?? [];
  const title = fields.indexOf("name");
  const year = fields.indexOf("year");
  const uri = fields.indexOf("letterboxd uri");
  if (title < 0 || (year < 0 && uri < 0) || fields.some(s => ["rating", "review", "watched date"].includes(s))) {
    throw new Error("Choose watchlist.csv from your Letterboxd export. Look for the Name, Year and Letterboxd URI columns.");
  }
  const seen = new Set();
  const films = [];
  for (const row of rows) {
    const name = row[title]?.replace(/\s+/g, " ");
    if (!name) continue;
    const date = /^\d{4}$/.test(row[year]) ? row[year] : "";
    const link = row[uri] ? filmLink(row[uri]) : "";
    const id = link || JSON.stringify([name.toLowerCase(), date]);
    if (seen.has(id)) continue;
    seen.add(id);
    films.push({ name, year: date, link });
  }
  if (!films.length) throw new Error("This watchlist is empty. Choose a CSV with at least one movie.");
  return films;
}

// Draw without replacement. The order used to animate the reel is independent.
function drawFilm(films, picked) {
  if (picked.size === films.length) picked.clear();
  const pool = films.filter(f => !picked.has(f));
  const film = pool[Math.floor(Math.random() * pool.length)];
  picked.add(film);
  return film;
}
