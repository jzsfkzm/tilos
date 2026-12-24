# Tilos player

A lean local player for [Tilos Rádió](https://tilos.hu):

- **Adások**: every broadcast, newest first, going back a week at a time
- **Kedvencek**: star a show, then see the newest episodes of the shows you starred, at
  its own address, `/favorites`
- **Shows**: open a broadcast row to see its show’s archive at `/show/<slug>`; use its play button to listen
- **Player**: archived episodes with seeking and adjustable playback speed, and the live stream at a quality you choose
- **Resume**: each episode carries on where you left it, and its row shows the position
- **Reload**: reloading the page carries on with the broadcast that was on; a fresh visit
  shows it paused, ready to continue. Browsers do not let a freshly loaded page start
  sound by itself, so after a reload from the browser's button playback starts on your
  first click or key press. Reloading with the keyboard while something plays avoids that
  in Chromium browsers, as does allowing sound or autoplay for the site in the browser's
  site settings
- **Settings**: the logo opens a drawer for the language, mode, archive playback speed, and portable settings
- **Install**: it can be put on a phone's home screen and then opens like an app (see
  below)
- **Search**: the magnifier opens a search over every show the station has or had, by
  name; hits can be starred from there
- **Scroll position**: a reload puts the list back exactly where it was scrolled to,
  loading earlier weeks again if it was further down
- **Keyboard**: Space pauses and resumes, → skips ahead 30 seconds, ← skips back 10

Favorites, the chosen live quality, language and mode, the position in each episode and
the last broadcast played are kept in the browser's local storage. The scroll position is kept per browser
tab, in session storage. Which tab is showing is in the address.

## Run

```sh
npm install
npm run dev            # http://localhost:5173
npm run dev -- --host  # also reachable from a phone on the same network
```

The app reads tilos.hu's JSON API through the dev server's `/api` proxy, because the API
sends no CORS headers. That means it needs `npm run dev` or `npm run preview` to work; a
static deployment would need a proxy of its own.

## Installing on a phone

The page is an installable web app: it has a manifest with its name, colours and icons.
The app itself does not nag about it; the browser does the offering.

- **Android** (Chrome, Edge, Samsung Internet): the browser offers it by itself once it
  judges the page worth it, and "Install app" or "Add to Home screen" is always in its
  menu.
- **iPhone and iPad**: Safari never offers it. Use Share, then "Add to Home Screen".

Browsers only treat a page as installable on a secure address: `https://…` or
`localhost`. The address `npm run dev -- --host` prints for other devices
(`http://192.168.…`) is neither, so on a phone the page works but cannot be installed
from it. Two ways around that:

- **Android, by USB**: open `chrome://inspect/#devices` in desktop Chrome, set up port
  forwarding for 5173, and open `http://localhost:5173` on the phone.
- **Any phone**: put an HTTPS tunnel (cloudflared, ngrok) in front of port 5173. Vite
  refuses host names it does not know, so add the tunnel's to `server.allowedHosts` in
  `vite.config.ts`.

## Availability monitoring

The settings drawer shows website, API, archive and live stream availability for the last
6 hours and hourly success proportions for the last 30 days.
On the production server, `scripts/monitor-tilos.py` checks the endpoints and writes
`tilos-status.json` in the web root. It retains individual samples for six hours and
hourly success and total counts for 30 days. A failed connection is recorded separately
from an HTTP error in the individual samples. The data describes the server's view, not
the listener's connection. The archive check uses an HTTP HEAD request to the archive
server's root; it does not verify playback of a particular recording. The live stream
check reads Icecast's status metadata once a minute and looks for the
128 kbps mount; it never downloads audio and cannot confirm the sound is playing. The
other endpoints are also checked every minute. Periods without checks have no data.

Install the collector as `/home/joco/tilos-monitor/monitor-tilos.py` on the server and
run it once per minute from joco's crontab, using a lock to avoid overlapping checks:

```cron
* * * * * /usr/bin/flock -n /tmp/tilos-monitor.lock /usr/bin/python3 /home/joco/tilos-monitor/monitor-tilos.py
```

Update the installed collector when changing the script. It runs independently of the
static app deployment. Test it with `python3 scripts/test_monitor_tilos.py`.

## Scripts

| Script                              | What it does                             |
| ----------------------------------- | ---------------------------------------- |
| `npm run check`                     | Typecheck, lint, format check and tests  |
| `npm test` / `npm run test:watch`   | Jest                                     |
| `npm run lint`                      | ESLint                                   |
| `npm run format`                    | Prettier, writing changes                |
| `npm run build` / `npm run preview` | Production build, and serving it locally |

## Where things are

- `src/api`: the tilos.hu client and the episode type
- `src/player`: the playback engine, the player bar, the live button and its quality menu
- `src/favorites`: the starred shows
- `src/features`: the feed, favorites, show archive, search, and settings
- `src/components`: the episode list both views share
- `src/i18n`: every text of the interface, in Hungarian and English
- `src/lib`: Budapest date formatting, list helpers, the local-storage store
- `src/test`: fixtures, a fake audio element and a stand-in API for tests

## Deployment and releases

GitHub Actions checks every pull request. A push to `main` builds and deploys the site,
checks its routes and API, then runs semantic-release. The workflow can also be started
manually on `main` from the Actions tab. It uses the repository's `DEPLOY_SSH_KEY` Actions
secret; the server restricts that key to uploads into the site's document root. Assets are
uploaded before the entry page. After the entry page is replaced, assets from older builds
are removed.

Semantic-release reads Angular-style commit messages: `feat` creates a minor release,
`fix` and `perf` create patch releases, and a breaking change creates a major release.
It creates a Git tag and a GitHub release with generated release notes, without changing
or committing version files. Commits that don't require a release still deploy. Historical
commits are counted individually from v1.0.0, with the current app reaching v1.29.0.
