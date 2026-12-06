# Tilos player

A React and TypeScript player for Tilos Rádió, built with Vite and Material UI. Keep the interface usable on phones and accessible in both Hungarian and English; user-facing text belongs in `src/i18n/messages.ts`.

## Product behavior

- The icon-only tabs are broadcasts (`/`), playlist (`/playlist`), and favorite shows (`/favorites`), in that order. Keep accessible names and tooltips on the tabs.
- Broadcast rows open the show archive in a closable modal at `/show/<slug>`; each row has a separate play/pause button. The show archive lists broadcasts without day headings, with a relative or calendar date in place of the show name. Direct show links and browser history must work. The player bar controls playback and seeking. Archive playback speed is adjustable in the settings and portable across browsers; live playback always runs at normal speed and uses the chosen stream quality.
- Stars favorite shows; playlist controls add or remove individual broadcasts. Hide show-type badges in the playlist and favorites lists. The current live broadcast has no playlist control. Playlist entries start in order of addition and can be reordered; finishing a queued episode removes it and starts the next entry when its recording is available.
- Favorites, playlist, playback positions, last playback, language, and other preferences persist in browser storage. Scroll position is per browser tab. Preserve graceful behavior when storage is unavailable.
- Search finds shows, and the station logo opens settings. The app supports keyboard playback shortcuts and can be installed from the browser.

## Development and checks

- Run `npm ci` to install dependencies and `npm run dev` for local development.
- Run `npm run check` for type checking, lint, formatting, and tests; run `npm run build` for a production build.
- The Tilos API does not provide the required CORS headers. Vite proxies `/api` to `https://tilos.hu` in development and preview; production must provide the same proxy. Client-side routes need a fallback to `index.html`.
- `src/player` contains playback and persistence; `src/playlist` holds the playlist; `src/components` contains shared episode rows and lists; `src/features` contains views, search, and settings. Tests use the fixtures and fake audio in `src/test`.

## Deployment

GitHub Actions deploys pushes to `main`, then semantic-release tags and publishes GitHub release notes without creating commits. The workflow uses the `DEPLOY_SSH_KEY` repository secret and a restricted server key. Production is `https://tilos.rambutan.hu`, served by Apache on `rambutan.hu` from `/var/www/tilos.rambutan.hu`. Apache proxies `/api` to `https://tilos.hu/api`, falls back to `index.html` for app routes, and serves HTTPS through Certbot. Build before deploying. Copy new assets before replacing `index.html`, and retain old hashed assets so already-open pages can still load them. Verify the home page, client routes, and API after deployment. Server administration requires appropriate SSH and sudo access; never put credentials in the repository.

## Commits

Use Angular-style commit messages: `type(scope): subject` or `type: subject`, for example `feat(playlist): advance after a broadcast ends`. Use a recognized type such as `feat`, `fix`, `docs`, `refactor`, `test`, `build`, `ci`, `perf`, or `chore`. Write the subject in the imperative, without a trailing period; use a scope when it clarifies the change. Explain breaking changes in the body with a `BREAKING CHANGE:` footer.
