"use strict";

const $ = selector => document.querySelector(selector);
if ($("#remote-notice")) $("#remote-notice").hidden = typeof posterEndpoint === "undefined" || !posterEndpoint;
const demoFilms = [
  ["Vertigo", "1958", "vertigo"],
  ["Life of Pi", "2012", "life-of-pi"],
  ["Dune", "2021", "dune-2021"],
  ["La La Land", "2016", "la-la-land"],
  ["In the Mood for Love", "2000", "in-the-mood-for-love"],
  ["The Village", "2004", "the-village"],
].map(([name, year, slug], art) => ({
  name, year, art, demo: true, link: "https://letterboxd.com/film/" + slug + "/",
}));
const picked = new Set();
let films = [];
let lastPick = null;
let busy = false;
let reading = false;
const count = n => n.toLocaleString() + (n === 1 ? " film" : " films");

// Reuse a fixed number of DOM nodes, even with thousands of films in the file.
const radius = 5;
const cards = Array.from({ length: radius * 2 + 1 }, () => {
  const node = document.createElement("div");
  $("#reel").append(node);
  return node;
});
const demoOpening = [...demoFilms.slice(-2), ...demoFilms.slice(0, 3), null, ...demoFilms.slice(3), ...demoFilms.slice(0, 2)];
let opening = demoOpening;
let frame = opening;

function showPoster(card, film) {
  if (card.film !== film || !film.poster || card.querySelector("img")) return;
  const image = new Image();
  image.alt = "";
  image.draggable = false;
  image.referrerPolicy = "no-referrer";
  image.onload = () => image.classList.add("ready");
  image.onerror = () => image.remove();
  image.src = film.poster;
  card.append(image);
}

function preparePosters(finalFrame) {
  if (typeof PosterCatalog === "undefined") return;
  // Fetch only the landing cards, closest to the winner first. The 18 passing
  // frames and the rest of the CSV never trigger lookups.
  const limit = Math.min(radius, Math.ceil(innerWidth / (2 * cards[0].offsetWidth)));
  const targets = new Set();
  for (let i = 0; i <= limit; i++) {
    targets.add(finalFrame[radius - i]);
    targets.add(finalFrame[radius + i]);
  }
  for (const film of targets) {
    if (!film || film.spacer || film.poster) continue;
    PosterCatalog.posterFor(film).then(url => {
      if (!url) return;
      film.poster = url;
      // A slow response may arrive after a re-spin or a different CSV import.
      for (const card of cards) showPoster(card, film);
    });
  }
}

function paint(card, film) {
  if (card.film === film) return;
  card.film = film;
  card.replaceChildren();
  if (!film) {
    card.className = "card mystery";
    card.innerHTML = '<span>?</span><i></i><i></i><i></i><i></i>';
    return;
  }
  if (film.spacer) {
    card.className = "card spacer art-" + film.art;
    return;
  }
  card.className = "card art-" + film.art + (film.demo ? " sample" : " custom");
  const name = document.createElement("b");
  name.textContent = film.name;
  name.dir = "auto";
  if (!film.demo) {
    const year = document.createElement("small");
    year.textContent = film.year;
    card.append(year);
    const size = Math.min(16, 61 / Math.sqrt(film.name.length + 1));
    name.style.fontSize = Math.max(7.5, size) + "cqw";
  }
  card.append(name);
  showPoster(card, film);
}

function render(sequence, position = 0, slide = false) {
  const start = Math.round(position);
  for (let k = 0; k < cards.length; k++) {
    const card = cards[(start + k) % cards.length];
    const offset = k + start - radius - position;
    const d = Math.abs(offset);
    const film = sequence[start + k];
    // Slide existing posters into place. Recycled cards enter at the outer edges.
    card.classList.toggle("slide", slide && card.film === film);
    paint(card, film);
    card.classList.toggle("center", offset === 0);
    card.style.setProperty("--x", offset);
    card.style.setProperty("--d", d);
    card.style.setProperty("--focus", Math.max(0, 1 - d));
  }
}

function showOpening() {
  $("#browse").hidden = true;
  frame = opening;
  render(frame);
  preparePosters(frame);
}

function filmAt(index) {
  return films[((index % films.length) + films.length) % films.length];
}

function frameAt(index) {
  return cards.map((_, slot) => {
    const distance = slot - radius;
    // Short lists show each film once, with artwork filling the empty slots.
    if (distance <= -Math.ceil(films.length / 2) || distance > Math.floor(films.length / 2)) {
      return { spacer: true, art: (index + distance + 6) % 6 };
    }
    return filmAt(index + distance);
  });
}

function spin() {
  if (busy || !films.length) return;
  busy = true;
  $("#browse").hidden = $("#back-to-pick").hidden = true;
  $("#help [data-import]").disabled = true;
  $("#error").hidden = true;
  $("#spin").disabled = $("#manage").disabled = $("#leave").disabled = true;
  $("#movie-link").hidden = true;
  $("#spin span").textContent = "Spinning…";
  $("#result").textContent = "";
  $("#status").textContent = "";
  $("#leave").hidden = true;
  document.body.classList.add("spinning");
  lastPick = drawFilm(films, picked);
  const steps = 18;
  const sequence = frame.slice();
  const index = films.indexOf(lastPick);
  for (let i = sequence.length; i < steps; i++) {
    sequence.push(filmAt(index + i - steps - radius));
  }
  const landing = frameAt(index);
  sequence.push(...landing);
  preparePosters(landing);
  const duration = matchMedia("(prefers-reduced-motion: reduce)").matches || films.length === 1 ? 0 : 2450;
  const start = performance.now();
  function tick(now) {
    const t = duration ? Math.max(0, Math.min(1, (now - start) / duration)) : 1;
    if (t < 1) {
      render(sequence, steps * (1 - (1 - t) ** 3));
      requestAnimationFrame(tick);
    } else {
      frame = landing;
      render(frame);
      showResult(lastPick);
    }
  }
  requestAnimationFrame(tick);
}

function showResult(film) {
  busy = false;
  $("#help [data-import]").disabled = false;
  document.body.classList.remove("spinning");
  $("#browse").hidden = films.length < 2;
  $("#back-to-pick").hidden = film === lastPick;
  $("#result").textContent = film.name;
  if (film.year) {
    const year = document.createElement("span");
    year.textContent = " (" + film.year + ")";
    $("#result").append(year);
  }
  const remaining = films.length - picked.size;
  $("#spin").hidden = films.length === 1;
  $("#spin span").textContent = remaining ? "Spin again" : "Start over";
  $("#spin").disabled = $("#manage").disabled = $("#leave").disabled = false;
  const link = $("#movie-link");
  link.hidden = false;
  link.href = film.link || "https://letterboxd.com/search/films/" + encodeURIComponent(film.name) + "/";
  link.firstChild.textContent = film.link ? "View on Letterboxd" : "Search Letterboxd";
  const progress = remaining ? count(remaining) + " left" :
    (films.length === 1 ? "Only film on this list" : "All films picked");
  $("#status").textContent = film.rank ? "Rank #" + film.rank + " · " + progress : progress;
  $("#leave").hidden = false;
}

// Browsing changes the visible frame only. Only spin() draws from the pool.
function browseTo(film) {
  if (busy || films.length < 2 || !film || film.spacer || film === frame[radius]) return;
  const index = films.indexOf(film);
  if (index < 0) return;
  let shift = index - films.indexOf(frame[radius]);
  if (Math.abs(shift) > films.length / 2) shift -= Math.sign(shift) * films.length;
  const slide = Math.abs(shift) <= radius;
  if (slide) {
    // Rotate card references so the same DOM nodes follow their films across the reel.
    cards.push(...cards.splice(0, (shift + cards.length) % cards.length));
  }
  frame = frameAt(index);
  preparePosters(frame);
  render(frame, 0, slide);
  showResult(film);
}

function stepBy(direction) {
  if (!busy && films.length > 1) browseTo(filmAt(films.indexOf(frame[radius]) + direction));
}

$("#previous").onclick = () => stepBy(-1);
$("#next").onclick = () => stepBy(1);
$("#back-to-pick").onclick = () => {
  browseTo(lastPick);
  $("#spin").focus({ preventScroll: true });
};
document.addEventListener("keydown", event => {
  if ($("#browse").hidden || $("dialog[open]") || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  stepBy(event.key === "ArrowLeft" ? -1 : 1);
});

const stage = $(".stage");
let gesture = null;
let swiped = false;
stage.addEventListener("pointerdown", event => {
  if ($("#browse").hidden || !event.isPrimary || event.button !== 0 || event.target.closest("button")) return;
  swiped = false;
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
  const target = event.target.closest(".card") || stage;
  target.setPointerCapture(event.pointerId);
});
stage.addEventListener("pointercancel", () => { gesture = null; });
stage.addEventListener("pointerup", event => {
  if (event.pointerId !== gesture?.id) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  gesture = null;
  swiped = Math.abs(dx) >= 32 && Math.abs(dx) > Math.abs(dy);
  if (swiped) stepBy(dx < 0 ? 1 : -1);
});
$("#reel").addEventListener("click", event => {
  if (!swiped && !$("#browse").hidden) browseTo(event.target.closest(".card")?.film);
});

function useList(list, { title = "Your watchlist", detail = count(list.length), leave = "Clear watchlist" } = {}) {
  films = list;
  lastPick = null;
  picked.clear();
  $("#error").hidden = true;
  const empty = !list.length;
  $("#tagline").hidden = $("#start").hidden = !empty;
  $("#loaded").hidden = $("#manage").hidden = empty;
  document.body.classList.toggle("playing", !empty);
  $("#library-heading").textContent = title;
  $("#list-label").textContent = title + " · " + detail;
  $("#leave").textContent = leave;
  $("#films").replaceChildren();
  $("#search").value = "";
  if (empty) {
    showOpening();
    $("#result").textContent = "";
    $("#movie-link").removeAttribute("href");
  } else spin();
}

async function readFile(file) {
  if (!file || busy || reading) return;
  reading = true;
  $("#error").hidden = true;
  try {
    if (/\.zip$/i.test(file.name)) throw new Error("Unzip the Letterboxd download first, then choose watchlist.csv.");
    if (!/\.csv$/i.test(file.name)) throw new Error("Choose a CSV file. You’ll find watchlist.csv in your unzipped export.");
    if (file.size > 20 * 1024 * 1024) throw new Error("This file is over 20 MB. Please select only watchlist.csv.");
    const source = await file.text();
    const list = parseWatchlist(source);
    list.forEach((film, i) => { film.art = i % demoFilms.length; });
    if (!busy) useList(list);
  } catch (err) {
    $("#error").textContent = err.message;
    $("#error").hidden = false;
  } finally {
    reading = false;
  }
}

const fileInput = $("#file");
document.querySelectorAll("[data-import]").forEach(button => {
  button.onclick = () => {
    if (busy) return;
    button.closest("dialog")?.close();
    fileInput.click();
  };
});
fileInput.onchange = () => {
  readFile(fileInput.files[0]);
  fileInput.value = "";
};
const overlay = $(".drop");
window.addEventListener("dragover", event => {
  if (!event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  overlay.hidden = busy || !!$("dialog[open]");
});
window.addEventListener("dragleave", event => {
  if (!event.relatedTarget) overlay.hidden = true;
});
window.addEventListener("drop", event => {
  event.preventDefault();
  overlay.hidden = true;
  if (!$("dialog[open]")) readFile(event.dataTransfer.files[0]);
});
$("#demo").onclick = () => useList(demoFilms, { title: "Demo watchlist", leave: "Exit demo" });

if (typeof genreLists !== "undefined") {
  const genre = $("#genre");
  const chartTitle = () => genre.value ? "Top 50 · " + genre.value : "IMDb Top 100";
  const updated = new Date(genreDate).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  });
  for (const name of Object.keys(genreLists)) {
    $("#genre optgroup").append(new Option(name, name));
  }
  let selectedGenre, chart;
  function selectChart() {
    if (selectedGenre === genre.value) return;
    selectedGenre = genre.value;
    const ids = genre.value ? genreLists[genre.value] : imdbTop100;
    chart = ids.map((tmdbId, i) => {
      const [name, year] = chartMovies[tmdbId];
      return { name, year, tmdbId, rank: i + 1, art: i % demoFilms.length,
        link: "https://letterboxd.com/tmdb/" + tmdbId };
    });
    $("#top100 span").textContent = "Spin " + chartTitle();
    // The first spin starts with this frame. Keep its posters in the selected genre.
    opening = genre.value ? [...chart.slice(-radius), null, ...chart.slice(0, radius)] : demoOpening;
    showOpening();
  }
  genre.onchange = selectChart;
  selectChart();
  $("#top100").onclick = () => {
    // Browsers may restore a select value without firing its change event.
    selectChart();
    useList(chart, {
      title: chartTitle(), detail: genre.value ? updated : "Jul 22, 2026", leave: "Change list",
    });
  };
  $("#chart-picker").hidden = false;
} else showOpening();
$("#spin").onclick = spin;
$("#leave").onclick = () => useList([]);

function displayList() {
  const query = $("#search").value.toLowerCase().trim();
  const matches = films.filter(film => (film.name + " " + film.year).toLowerCase().includes(query));
  $("#summary").textContent = query ? count(matches.length) + " found" : count(films.length) + " · " + picked.size + " picked";
  const rows = document.createDocumentFragment();
  for (const film of matches) {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.textContent = film.rank ? film.rank + ". " + film.name : film.name;
    if (film === frame[radius]) button.setAttribute("aria-current", "true");
    button.onclick = () => {
      $("#library").close();
      browseTo(film);
    };
    const detail = document.createElement("span");
    detail.textContent = (picked.has(film) ? "✓  " : "") + film.year;
    button.append(detail);
    row.append(button);
    rows.append(row);
  }
  $("#films").replaceChildren(rows);
  $("#films").scrollTop = 0;
}
$("#manage").onclick = () => {
  $("#search").value = "";
  displayList();
  $("#library").showModal();
  $('#films [aria-current="true"]')?.scrollIntoView({ block: "nearest" });
};
$("#search").oninput = displayList;
$("#reset").onclick = () => {
  $("#library").close();
  picked.clear();
  spin();
};
$("#help-open").onclick = () => $("#help").showModal();
document.querySelectorAll("dialog").forEach(dialog => {
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
});
window.addEventListener("resize", () => {
  if (!busy) preparePosters(frame);
});
window.addEventListener("online", () => preparePosters(frame));
