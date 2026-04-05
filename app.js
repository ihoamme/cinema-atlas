const IMAGE_BASE = "https://image.tmdb.org/t/p/original";
const POSTER_BASE = "https://image.tmdb.org/t/p/w500";
const FALLBACK_POSTER = "https://placehold.co/500x750/111625/f7f4ed?text=No+Poster";
const FALLBACK_BACKDROP = "https://placehold.co/1200x675/111625/f7f4ed?text=No+Backdrop";
const API_ROOT = "https://api.themoviedb.org/3";
const TOKEN = window.TMDB_CONFIG?.READ_ACCESS_TOKEN?.trim() || "";

const form = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const genreFilter = document.getElementById("genre-filter");
const sortFilter = document.getElementById("sort-filter");
const ratingFilter = document.getElementById("rating-filter");
const resultsTitle = document.getElementById("results-title");
const statusMessage = document.getElementById("status-message");
const setupBanner = document.getElementById("setup-banner");
const featuredSpotlight = document.getElementById("featured-spotlight");
const resultsGrid = document.getElementById("results-grid");
const movieCardTemplate = document.getElementById("movie-card-template");
const suggestionButtons = document.querySelectorAll("[data-suggestion]");
const loadMoreButton = document.getElementById("load-more-button");
const detailModal = document.getElementById("detail-modal");
const modalContent = document.getElementById("modal-content");
const closeModalButton = document.getElementById("close-modal-button");

const state = {
  genres: new Map(),
  query: "",
  page: 1,
  totalPages: 1,
  selectedGenre: "",
  sortBy: "popularity.desc",
  minVote: "0",
  currentMovies: []
};

form.addEventListener("submit", handleSearchSubmit);
genreFilter.addEventListener("change", handleFilterChange);
sortFilter.addEventListener("change", handleFilterChange);
ratingFilter.addEventListener("change", handleFilterChange);
loadMoreButton.addEventListener("click", handleLoadMore);
closeModalButton.addEventListener("click", closeModal);
detailModal.addEventListener("click", (event) => {
  if (event.target.dataset.closeModal === "true") {
    closeModal();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !detailModal.classList.contains("hidden")) {
    closeModal();
  }
});

suggestionButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const query = button.dataset.suggestion;
    searchInput.value = query;
    state.query = query;
    refreshCatalog();
  });
});

boot();

async function boot() {
  if (!TOKEN) {
    showTokenSetupState();
    return;
  }

  try {
    await loadGenres();
    await refreshCatalog();
  } catch (error) {
    renderRequestError(error);
  }
}

async function loadGenres() {
  const response = await apiRequest("/genre/movie/list");
  const genres = response.genres || [];

  genres.forEach((genre) => {
    state.genres.set(genre.id, genre.name);

    const option = document.createElement("option");
    option.value = String(genre.id);
    option.textContent = genre.name;
    genreFilter.appendChild(option);
  });
}

async function handleSearchSubmit(event) {
  event.preventDefault();
  state.query = searchInput.value.trim();
  await refreshCatalog();
}

async function handleFilterChange() {
  state.selectedGenre = genreFilter.value;
  state.sortBy = sortFilter.value;
  state.minVote = ratingFilter.value;
  await refreshCatalog();
}

async function handleLoadMore() {
  if (state.page >= state.totalPages) {
    return;
  }

  state.page += 1;
  loadMoreButton.disabled = true;
  loadMoreButton.textContent = "Loading...";

  try {
    const response = await fetchCatalogPage();
    appendMovieGrid(response.results || []);
    state.totalPages = response.total_pages || state.totalPages;
    statusMessage.textContent = `Loaded page ${state.page} of ${state.totalPages}.`;
  } catch (error) {
    renderRequestError(error);
  } finally {
    updateLoadMoreVisibility();
    loadMoreButton.disabled = false;
    loadMoreButton.textContent = "Load More";
  }
}

async function refreshCatalog() {
  state.page = 1;
  resultsTitle.textContent = state.query ? `Searching for "${state.query}"` : "Exploring the movie catalog";
  statusMessage.textContent = "Loading movies from TMDb...";
  resultsGrid.innerHTML = `<div class="setup-banner"><p class="setup-title">Loading</p><p>Fetching movies, filters, and spotlight content.</p></div>`;
  featuredSpotlight.classList.add("hidden");
  loadMoreButton.classList.add("hidden");

  const response = await fetchCatalogPage();
  state.totalPages = response.total_pages || 1;
  state.currentMovies = response.results || [];

  renderCatalog(response.results || []);
}

async function fetchCatalogPage() {
  if (state.query) {
    const response = await apiRequest("/search/movie", {
      query: state.query,
      page: state.page,
      include_adult: "false"
    });

    response.results = applyClientSideFilters(response.results || []);
    return response;
  }

  const params = {
    page: state.page,
    sort_by: state.sortBy,
    include_adult: "false",
    "vote_count.gte": "50"
  };

  if (state.selectedGenre) {
    params.with_genres = state.selectedGenre;
  }

  if (Number(state.minVote) > 0) {
    params["vote_average.gte"] = state.minVote;
  }

  return apiRequest("/discover/movie", params);
}

function renderCatalog(movies) {
  resultsGrid.innerHTML = "";

  if (!movies.length) {
    resultsTitle.textContent = state.query ? `No results for "${state.query}"` : "No movies found";
    statusMessage.textContent = "Try changing the search or filter settings.";
    resultsGrid.innerHTML = `<div class="setup-banner"><p class="setup-title">No results</p><p>TMDb returned no movies for the current search and filter combination.</p></div>`;
    updateLoadMoreVisibility();
    return;
  }

  const [spotlightMovie, ...gridMovies] = movies;
  renderSpotlight(spotlightMovie);
  appendMovieGrid(gridMovies);

  const genreLabel = state.selectedGenre ? state.genres.get(Number(state.selectedGenre)) : "All genres";
  resultsTitle.textContent = state.query ? `Results for "${state.query}"` : `${genreLabel} movies`;
  statusMessage.textContent = state.query
    ? `Showing search matches from TMDb page ${state.page} of ${state.totalPages}.`
    : `Discover mode is using TMDb filters and sort order "${readableSortLabel(state.sortBy)}".`;

  updateLoadMoreVisibility();
}

function renderSpotlight(movie) {
  const backdrop = movie.backdrop_path ? `${IMAGE_BASE}${movie.backdrop_path}` : FALLBACK_BACKDROP;
  const genres = mapGenreNames(movie.genre_ids).join(" / ") || "Genre unavailable";
  const year = formatYear(movie.release_date);
  const score = formatScore(movie.vote_average);

  featuredSpotlight.innerHTML = `
    <img class="spotlight-backdrop" src="${backdrop}" alt="Backdrop for ${escapeHtml(movie.title)}">
    <div class="spotlight-copy">
      <p class="eyebrow">Spotlight</p>
      <h3>${escapeHtml(movie.title)}</h3>
      <div class="meta-row">
        <span class="pill">${escapeHtml(year)}</span>
        <span class="pill">${escapeHtml(score)}</span>
        <span class="pill">${escapeHtml(genres)}</span>
      </div>
      <p class="spotlight-overview">${escapeHtml(movie.overview || "No overview available for this title.")}</p>
      <button class="detail-button spotlight-button" type="button" data-open-id="${movie.id}">Enter Movie Detail</button>
    </div>
  `;

  featuredSpotlight.querySelector("[data-open-id]")?.addEventListener("click", () => {
    openMovieDetail(movie.id);
  });

  featuredSpotlight.classList.remove("hidden");
}

function appendMovieGrid(movies) {
  movies.forEach((movie) => {
    const fragment = movieCardTemplate.content.cloneNode(true);
    const posterButton = fragment.querySelector(".poster-button");
    const poster = fragment.querySelector(".movie-poster");
    const year = fragment.querySelector(".movie-year");
    const score = fragment.querySelector(".movie-score");
    const title = fragment.querySelector(".movie-title");
    const genres = fragment.querySelector(".movie-genres");
    const overview = fragment.querySelector(".movie-overview");
    const detailButton = fragment.querySelector(".detail-button");

    poster.src = movie.poster_path ? `${POSTER_BASE}${movie.poster_path}` : FALLBACK_POSTER;
    poster.alt = `Poster for ${movie.title}`;
    year.textContent = formatYear(movie.release_date);
    score.textContent = formatScore(movie.vote_average);
    title.textContent = movie.title;
    genres.textContent = mapGenreNames(movie.genre_ids).join(" / ") || "Genre unavailable";
    overview.textContent = movie.overview || "No overview available for this movie.";

    [posterButton, detailButton].forEach((button) => {
      button.addEventListener("click", () => openMovieDetail(movie.id));
    });

    resultsGrid.appendChild(fragment);
  });
}

async function openMovieDetail(movieId) {
  modalContent.innerHTML = `<div class="setup-banner"><p class="setup-title">Loading details</p><p>Fetching cast, runtime, trailers, and extra metadata.</p></div>`;
  detailModal.classList.remove("hidden");
  detailModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  try {
    const movie = await apiRequest(`/movie/${movieId}`, {
      append_to_response: "credits,videos"
    });

    const poster = movie.poster_path ? `${POSTER_BASE}${movie.poster_path}` : FALLBACK_POSTER;
    const genres = (movie.genres || []).map((genre) => genre.name);
    const cast = (movie.credits?.cast || []).slice(0, 6).map((person) => person.name);
    const trailer = (movie.videos?.results || []).find((video) => video.site === "YouTube" && video.type === "Trailer");

    modalContent.innerHTML = `
      <img class="modal-poster" src="${poster}" alt="Poster for ${escapeHtml(movie.title)}">
      <div class="modal-copy">
        <p class="eyebrow">Movie Detail</p>
        <h2 id="modal-title">${escapeHtml(movie.title)}</h2>
        <div class="pill-row">
          <span class="pill">${escapeHtml(formatYear(movie.release_date))}</span>
          <span class="pill">${escapeHtml(formatScore(movie.vote_average))}</span>
          <span class="pill">${escapeHtml(formatRuntime(movie.runtime))}</span>
          <span class="pill">${escapeHtml(formatMoney(movie.revenue))}</span>
        </div>
        <p>${escapeHtml(movie.tagline || "No tagline available.")}</p>
        <p>${escapeHtml(movie.overview || "No overview available.")}</p>
        <p><strong>Genres:</strong> ${escapeHtml(genres.join(", ") || "Unavailable")}</p>
        <p><strong>Cast:</strong> ${escapeHtml(cast.join(", ") || "Unavailable")}</p>
        <p><strong>Language:</strong> ${escapeHtml((movie.spoken_languages || []).map((entry) => entry.english_name).join(", ") || "Unavailable")}</p>
        ${trailer ? `<a class="detail-button trailer-link" href="https://www.youtube.com/watch?v=${trailer.key}" target="_blank" rel="noreferrer">Watch Trailer</a>` : ""}
      </div>
    `;
  } catch (error) {
    modalContent.innerHTML = `<div class="setup-banner"><p class="setup-title">Unable to load details</p><p>${escapeHtml(error.message)}</p></div>`;
  }
}

function closeModal() {
  detailModal.classList.add("hidden");
  detailModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

async function apiRequest(path, params = {}) {
  const url = new URL(`${API_ROOT}${path}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value !== undefined && value !== null) {
      url.searchParams.set(key, value);
    }
  });

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`TMDb request failed with status ${response.status}.`);
  }

  return response.json();
}

function showTokenSetupState() {
  setupBanner.classList.remove("hidden");
  resultsTitle.textContent = "TMDb setup required";
  statusMessage.textContent = "Add your token in config.js, then reload the page.";
  resultsGrid.innerHTML = `
    <div class="setup-banner">
      <p class="setup-title">Before you start</p>
      <p>Open <code>config.js</code> and paste your TMDb Read Access Token into <code>READ_ACCESS_TOKEN</code>.</p>
    </div>
  `;
}

function renderRequestError(error) {
  resultsTitle.textContent = "Catalog unavailable";
  statusMessage.textContent = "The movie request failed.";
  resultsGrid.innerHTML = `
    <div class="setup-banner">
      <p class="setup-title">Request failed</p>
      <p>${escapeHtml(error.message)}</p>
    </div>
  `;
}

function updateLoadMoreVisibility() {
  const shouldShow = TOKEN && state.page < state.totalPages && resultsGrid.children.length > 0;
  loadMoreButton.classList.toggle("hidden", !shouldShow);
}

function applyClientSideFilters(movies) {
  return movies.filter((movie) => {
    const matchesGenre = !state.selectedGenre || (movie.genre_ids || []).includes(Number(state.selectedGenre));
    const matchesVote = Number(state.minVote) === 0 || movie.vote_average >= Number(state.minVote);
    return matchesGenre && matchesVote;
  });
}

function mapGenreNames(genreIds = []) {
  return genreIds
    .map((genreId) => state.genres.get(genreId))
    .filter(Boolean);
}

function formatYear(dateString) {
  if (!dateString) {
    return "Year unavailable";
  }

  return new Date(dateString).getFullYear().toString();
}

function formatScore(voteAverage) {
  if (typeof voteAverage !== "number") {
    return "No score";
  }

  return `${voteAverage.toFixed(1)}/10`;
}

function formatRuntime(runtime) {
  if (!runtime) {
    return "Runtime unavailable";
  }

  const hours = Math.floor(runtime / 60);
  const minutes = runtime % 60;
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function formatMoney(amount) {
  if (!amount) {
    return "Revenue unavailable";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1
  }).format(amount);
}

function readableSortLabel(sortValue) {
  const labels = {
    "popularity.desc": "Popularity",
    "vote_average.desc": "Highest rated",
    "primary_release_date.desc": "Newest",
    "revenue.desc": "Biggest box office"
  };

  return labels[sortValue] || sortValue;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
