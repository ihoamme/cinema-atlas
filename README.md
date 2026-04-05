# Cinema Atlas

An immersive movie explorer built with `HTML`, `CSS`, and `JavaScript`.

## Why this version is more advanced

The original starter app used the public iTunes Search API. That was good for learning `fetch()`, but not for a serious movie explorer.

This version is designed around **TMDb** so we can support:

- a much larger movie catalog
- search plus discovery browsing
- genre filters
- sorting
- pagination
- detailed movie overlays with cast and trailers

## Important note

No public movie API literally gives you "all movies" in one single response. The realistic approach is:

- use a large catalog API
- search and page through results
- filter and discover movies dynamically

That is what this project now does.

## Setup

1. Create a TMDb account.
2. Get your **Read Access Token** from TMDb.
3. Open [config.js](C:\Users\MonPC\Documents\New project\movie-search-app\config.js).
4. Paste your token here:

```js
window.TMDB_CONFIG = {
  READ_ACCESS_TOKEN: "paste-your-token-here"
};
```

5. Open [index.html](C:\Users\MonPC\Documents\New project\movie-search-app\index.html) in a browser.

If your browser blocks requests from `file://`, run a local server:

```powershell
cd "C:\Users\MonPC\Documents\New project\movie-search-app"
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Deploy on Netlify

If you want a public `https://...` URL for TMDb account setup:

1. Put the `movie-search-app` folder in its own GitHub repository.
2. In Netlify, choose `Add new site` -> `Import an existing project`.
3. Select the GitHub repository.
4. Use these settings for this static app:
   - Build command: leave empty
   - Publish directory: leave empty if the repo contains only this app
5. Deploy the site.

Netlify will give you a URL like:

```text
https://your-site-name.netlify.app
```

You can use that public URL in TMDb.

## Security note

Do not commit your TMDb token to GitHub. Keep [config.js](C:\Users\MonPC\Documents\New project\movie-search-app\config.js) empty in the repository until you are ready to test locally.

## Files

- [index.html](C:\Users\MonPC\Documents\New project\movie-search-app\index.html) for layout
- [styles.css](C:\Users\MonPC\Documents\New project\movie-search-app\styles.css) for the cinematic UI
- [app.js](C:\Users\MonPC\Documents\New project\movie-search-app\app.js) for TMDb search, discovery, paging, and modal logic
- [config.js](C:\Users\MonPC\Documents\New project\movie-search-app\config.js) for your local token

## TMDb docs used

- [Getting Started](https://developer.themoviedb.org/)
- [Finding Data](https://developer.themoviedb.org/docs/finding-data)
- [Search Movies](https://developer.themoviedb.org/reference/search-movie)
- [Discover Movies](https://developer.themoviedb.org/reference/discover-movie)
- [Movie Details](https://developer.themoviedb.org/reference/movie-details)
- [Append To Response](https://developer.themoviedb.org/docs/append-to-response)

## Production note

For a real deployed app, do not expose a privileged token directly in browser code. Use a backend or serverless proxy.
