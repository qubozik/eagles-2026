# Eagles 2026 Season Overview

A public, multi-page overview of the Philadelphia Eagles' 2026 NFL season. It shows a live schedule and results, roster, team stats and leaders, NFC East standings, curated news links, and an injury report (live statuses plus a manually maintained history timeline).

Built with React 19, Vite 8, React Router 8 (declarative mode), and Vitest. Data comes from ESPN's public, unofficial NFL API through a small allowlisted Vercel serverless proxy. **No environment variables or API keys are required.**

## Pages

| Route | What it shows |
| --- | --- |
| `/` | Hero with the current record, next and last game, and the top three curated headlines |
| `/schedule` | Every 2026 Eagles game grouped by week, with bye weeks, W/L/T badges, scores, and a postseason section when present |
| `/roster` | Players grouped by position with jersey number, age, experience, measurements, and status |
| `/stats` | Regular-season record, team stats, stat leaders, and NFC East standings |
| `/news` | Curated external links from `src/data/news.json`, newest first |
| `/injuries` | Live injury statuses from ESPN and the manual timeline from `src/data/injury-history.json` |

## Quick start

Requires Node.js 22.22 or newer.

```bash
npm install

# App + /api/espn via the Vercel CLI (first run may ask you to link the project)
npm run dev

# UI only (API calls need the proxy, so use npm run dev for data)
npm run dev:client

npm run build   # outputs dist/
npm test        # Vitest: transform, format, proxy, hook, schema, and page tests
```

`npm run dev` runs `vercel dev`, which serves the Vite app and the `api/espn.js` function together. `npm run dev:client` runs plain Vite for UI-only work.

## No environment variables

This project needs **no environment variables, secrets, or API keys**. ESPN's public endpoints are keyless, and every key in `api/espn.js` is a fixed allowlist entry. Do not add `.env` files or credentials to the repository.

## How the data layer works

- `api/espn.js` is the only code that talks to ESPN. It maps `?resource=<key>` to hard-coded URLs, never accepts a URL from the client, returns `400` for unknown resources and `502` when upstream fails, and sets `Cache-Control: public, s-maxage=300, stale-while-revalidate=900` on successful responses.
- `src/lib/api.js` calls `/api/espn?resource=…` and turns failures into friendly `ApiError` messages.
- `src/hooks/useEspnResource.js` manages loading/error state, aborting in-flight requests on unmount.
- `src/lib/transform.js` contains pure functions that normalize ESPN payloads into the app's shapes. ESPN is unofficial and its shapes can change; the transform layer plus fixtures in `tests/fixtures/` isolate those quirks.

### Resource map (finalized in `api/espn.js`)

Team **21** is the Philadelphia Eagles, season **2026**, regular season type **2**.

| `resource` | Upstream URL(s), in priority order |
| --- | --- |
| `schedule` | `site.api.espn.com/.../teams/21/schedule?season=2026` |
| `standings` | `site.web.api.espn.com/apis/v2/.../standings?season=2026&seasontype=2`, then `site.api.espn.com/apis/v2/.../standings` |
| `roster` | `site.api.espn.com/.../teams/21/roster` |
| `injuries` | `site.api.espn.com/.../injuries?team=21`, then `.../teams/21/injuries`, then the league-wide `.../injuries` (trimmed to the Eagles group in the proxy) |
| `news` | `site.api.espn.com/.../news?team=21&limit=25` |
| `teamStats` | `sports.core.api.espn.com/.../seasons/2026/types/2/teams/21/statistics` |
| `leaders` | `sports.core.api.espn.com/.../seasons/2026/types/2/teams/21/leaders` (athlete `$ref`s are resolved server-side), fallback `site.web.api.espn.com/apis/site/v3/.../teamleaders` |

The schedule proxy uses the team-specific schedule endpoint rather than a league-wide schedule so the app never filters 32 teams' games in the browser. The injuries proxy filters a league-wide payload down to the Eagles before returning it, keeping the response under serverless size limits.

## Weekly update workflow (manual JSON files)

Two files are edited directly in GitHub:

- `src/data/news.json` — curated external links
- `src/data/injury-history.json` — injury history timeline (no ESPN API exposes historical injury timelines)

Both are arrays sorted **newest first**. To update:

1. Open the file on GitHub and choose **Edit** (or edit locally and commit to a branch).
2. Add or change an entry, keeping every required field (see schemas below).
3. Commit. Vercel builds a preview for a branch or updates production after merge to `main`.
4. Run `npm test` locally or wait for CI/review. Schema validation tests fail with a clear message if a required field is missing or malformed.

The starter `news.json` links point to ESPN's Eagles team pages, and the starter `injury-history.json` entries are sample data. Replace them with the stories and injury notes you want to feature.

### `src/data/news.json`

Array of objects. Required fields:

| Field | Type | Notes |
| --- | --- | --- |
| `date` | string | `YYYY-MM-DD`; used for sorting newest first |
| `headline` | string | Non-empty link text |
| `source` | string | Publication name, e.g. `ESPN` |
| `url` | string | Valid `http(s)` URL |

```json
[
  {
    "date": "2026-12-18",
    "headline": "Philadelphia Eagles news, schedule and team coverage on ESPN",
    "source": "ESPN",
    "url": "https://www.espn.com/nfl/team/_/name/phi/philadelphia-eagles"
  }
]
```

### `src/data/injury-history.json`

Array of objects. Required fields:

| Field | Type | Notes |
| --- | --- | --- |
| `date` | string | `YYYY-MM-DD` |
| `player` | string | Player name |
| `injury` | string | Injury description |
| `status` | string | e.g. `Out`, `Questionable` |
| `gamesMissed` | integer | `>= 0` |

Optional fields: `note` (string), `sourceUrl` (`http(s)` URL).

```json
[
  {
    "date": "2026-12-18",
    "player": "A.J. Brown",
    "injury": "Hamstring",
    "status": "Questionable",
    "gamesMissed": 0,
    "note": "Limited in practice.",
    "sourceUrl": "https://www.espn.com/nfl/team/injuries/_/name/phi/philadelphia-eagles"
  }
]
```

The Injuries page falls back to the latest entry per player from this file if the live report is unavailable, and always shows the full timeline with games-missed totals.

## Deployment on Vercel

- Framework preset: **Vite**
- Build command: `npm run build`
- Output directory: `dist`
- Environment variables: **none**
- `vercel.json` rewrites client routes to `/index.html`; the `/api/espn` serverless function is matched before the rewrite, so deep links such as `/roster` work on the deployed preview.
- Every pushed branch gets a Vercel preview; merging into `main` updates the live site.

## Tests

```bash
npm test
```

- `tests/lib/format.test.js` — date/TBD, record, percentage, height/weight/experience formatting
- `tests/lib/transform.test.js` — normalizers against fixtures, W/L/T and tie results, TBD kickoffs, bye weeks, standings fallbacks, injury filtering, leader enrichment results, history summaries
- `tests/api/espn.test.js` — proxy allowlist, 400/405/502 behavior, cache headers, injuries trimming, leader athlete resolution
- `tests/lib/api.test.js`, `tests/hooks/useEspnResource.test.jsx` — client error handling, abort/abort-safe state, refresh
- `tests/pages/*.test.jsx` — smoke tests for Home, Schedule, Roster, Stats, News, and Injuries, including mocked API failures
- `tests/data/manualData.test.js` — schema validation for `news.json` and `injury-history.json`

## Project structure

```
api/espn.js               Vercel proxy (allowlist + cache headers)
src/
  main.jsx, App.jsx       Router + layout
  index.css               Eagles theme (midnight green #004C54, silver #A5ACAF)
  lib/                    api, transform, format
  hooks/                  useEspnResource
  components/             Header, Footer, TeamLogo, GameCard, StatusBadge, Loading, ErrorState, SectionHeading, EmptyState
  pages/                  Home, Schedule, Roster, Stats, News, Injuries
  data/                   news.json, injury-history.json
 tests/                    fixtures, unit tests, schema tests, page smoke tests
```

## Notes and caveats

- ESPN's endpoints are public but unofficial and undocumented; they can change or be rate-limited. The proxy caches successful responses at the CDN for 5 minutes and the app shows friendly error states rather than a blank page.
- Team logos are hotlinked from ESPN's CDN; `TeamLogo` falls back to the team abbreviation if an image fails to load.
- The 2026 regular season is in progress; TBD kickoff times display as "TBD" rather than a guessed date.
- This is an unofficial fan project and is not affiliated with the NFL or the Philadelphia Eagles.
