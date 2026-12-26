// Each record represents one public film match. No CSV, user ID, or pick history.
const normalize = value => (value || "").toLowerCase().replaceAll("&", "and")
  .normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");

function match(results, name, year) {
  const matches = results.filter(item => {
    if (item.adult || !["movie", "tv"].includes(item.media_type)) return false;
    if ((item.release_date || item.first_air_date || "").slice(0, 4) !== year) return false;
    return [item.title, item.original_title, item.name, item.original_name]
      .some(title => normalize(title) === name);
  });
  if (matches.length !== 1) return null;
  return /^\/([a-zA-Z0-9]{12,64})\.jpg$/.exec(matches[0].poster_path)?.[1] ?? null;
}

async function lookup(env, title, year) {
  const name = normalize(title);
  const key = year + ":" + name;
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare("SELECT poster FROM posters WHERE lookup_key = ? AND expires > ?")
    .bind(key, now).first();
  if (row) return { poster: row.poster };

  const budget = await env.SEARCHES.limit({ key: "tmdb" });
  if (!budget.success) return { status: 429 };
  const url = new URL("https://api.themoviedb.org/3/search/multi");
  url.searchParams.set("query", title);
  url.searchParams.set("include_adult", "false");
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + env.TMDB_READ_TOKEN, Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) return { status: response.status === 429 ? 429 : 502 };
  const { results } = await response.json();
  if (!Array.isArray(results)) return { status: 502 };
  const poster = match(results, name, year);
  // Retry unresolved titles in a day. Successful matches last 90 days.
  await env.DB.prepare("INSERT OR REPLACE INTO posters(lookup_key, poster, expires) VALUES (?, ?, ?)")
    .bind(key, poster, now + (poster ? 90 : 1) * 86400).run();
  return { poster };
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/poster") return new Response(null, { status: 404 });
    if (!env.ALLOWED_ORIGIN || request.headers.get("Origin") !== env.ALLOWED_ORIGIN) {
      return new Response(null, { status: 403 });
    }
    const headers = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      "Cache-Control": "no-store",
      Vary: "Origin",
    };
    const respond = (status, poster = null) => Response.json({ poster }, { status, headers });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return respond(405);
    if (!env.TMDB_READ_TOKEN) return respond(503);
    if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") return respond(415);
    const size = Number(request.headers.get("Content-Length"));
    if (!size || size > 2048) return respond(413);
    const allowed = await env.REQUESTS.limit({ key: request.headers.get("CF-Connecting-IP") || "local" });
    if (!allowed.success) return respond(429);
    const data = await request.json().catch(() => null);
    if (typeof data?.title !== "string" || data.title.length > 240 || !normalize(data.title) ||
        typeof data.year !== "string" || !/^\d{4}$/.test(data.year) || Object.keys(data).length !== 2) {
      return respond(400);
    }
    try {
      const result = await lookup(env, data.title.trim(), data.year);
      return respond(result.status || 200, result.poster);
    } catch {
      // Never send service errors or credentials to browsers or store a failed request.
      return respond(503);
    }
  },
  async scheduled(_event, env) {
    await env.DB.prepare("DELETE FROM posters WHERE expires <= ?").bind(Math.floor(Date.now() / 1000)).run();
  },
};
