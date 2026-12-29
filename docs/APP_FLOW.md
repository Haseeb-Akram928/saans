# App flow

How data moves through Saans, and what a person using the app sees at each step.

## 1. Ingestion: upstream → database

Runs when the API starts and then every 30 minutes (`INGEST_INTERVAL_MINUTES`). A run that is still going blocks the next one from starting.

```mermaid
sequenceDiagram
  autonumber
  participant T as Timer (server.ts)
  participant I as runIngest
  participant S as Source (open-meteo.ts)
  participant OM as Open-Meteo API
  participant DB as SQLite

  T->>I: tick
  I->>S: fetchObservations(16 cities)
  S->>OM: GET /v1/air-quality?latitude=…&longitude=…&hourly=pm2_5,pm10&past_days=2
  OM-->>S: one hourly series per city
  S->>S: map to cities by order, drop future (forecast) hours,<br/>drop negative/non-numeric values
  S-->>I: Observation[] (~1,000 rows)
  I->>DB: upsert in one transaction
  I->>DB: meta.lastIngestAt = now
```

**On failure** (network error, HTTP error, unexpected shape): the error is logged, nothing is written, and the next tick tries again. Because each run re-requests two days, a missed run leaves no gap.

### Ground stations

If `OPENAQ_API_KEY` is set, `runStationIngest` runs on the same timer, but separately from the cities:

1. Get the list of stations in Pakistan (one request), keep the usable ones and save them to `stations`.
2. Skip every station that hasn't finished a new hour since the last run.
3. For the rest, fetch two days of hourly values, one station at a time, and upsert them into `station_observations`.

Requests are at least 1.1 seconds apart, because OpenAQ allows 60 a minute. The first run takes 3–4 minutes. After that, a run with nothing new takes seconds.

If OpenAQ's hourly endpoint fails for a station whose raw values are already hourly means, the latest value is stored instead. Any other failure is logged and that station is tried again on the next run.

## 2. API request: database → reading

Example: `GET /v1/latest`.

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant F as Fastify (app.ts)
  participant DB as SQLite
  participant R as buildReading (readings.ts)
  participant K as core

  C->>F: GET /v1/latest
  loop each tracked city
    F->>DB: latest 12 rows for (city, source)
    F->>R: city + rows (newest first)
    R->>R: place rows by "hours ago" (gaps stay empty)
    R->>K: nowcast(pm25[12]), nowcast(pm10[12])
    R->>K: overallAqi → worst pollutant, cap at 500
    R->>K: categoryFor(aqi)
    R-->>F: CityReading or null (not enough data)
  end
  F->>F: drop nulls, sort worst first
  F-->>C: 200 JSON + Cache-Control: max-age=300
```

`GET /v1/cities/:id/history` skips NowCast and returns each stored hour with its own single-hour AQI, which is what a chart needs.

`GET /v1/stations` works like `/v1/latest`, but reads `station_observations` and checks the age of the newest hour first. Stations that are stale, stuck or very different from their neighbours get no AQI ([rules](DATA_AND_METHODOLOGY.md#ground-stations)).

## 3. Web app: what the user sees

```mermaid
flowchart TD
  A([Open saans]) --> A2{?lang= in URL?}
  A2 -- yes --> C
  A2 -- no --> B{Saved language?}
  B -- yes --> C[Use that EN/UR]
  B -- no --> D[Use browser language]
  C --> E[Render shell + empty map]
  D --> E
  E --> F[GET /v1/latest]
  F -->|loading| G[Show 'Loading air quality…']
  F -->|error| H[Show error + Try again]
  H -->|click| F
  F -->|0 readings| I[Show 'still collecting data']
  F -->|readings| J[Select ?city= if it has a reading, else worst city]
  J --> K[Map: coloured AQI pins, fit to all cities]
  J --> L[Card: AQI, band, advice, PM2.5/PM10]
  J --> M[List: ranking worst → best]
  E --> U[GET /v1/stations]
  U -->|stations in selected city| V[Sensor list: worst 5, then 'Show all']
  K -- click pin --> N[Select that city]
  M -- click row --> N
  N --> L
  N --> O[Pan map if city is off-screen]
  N --> S[Write ?city= to the URL, no reload]
  P([Every 10 minutes]) --> F
  Q([Toggle اردو / English]) --> R[Swap strings, set dir=rtl/ltr, save choice, write ?lang=]
```

### Shareable links

The selected city and language live in the URL, so a link opens straight to a city: `/?city=karachi`, or `/?city=lahore&lang=ur` for Urdu.

- Selecting a city or switching language updates the URL with `history.replaceState`: no reload, and no extra Back-button entries.
- `?city=` is checked once readings load. An unknown id falls back to the worst city and the URL is corrected.
- `lang` is written only for Urdu. A link without it opens in the reader's saved or browser language.
- The logic lives in `apps/web/src/url-state.ts`.

### States

| State | What's on screen | Notes |
| --- | --- | --- |
| Loading | Map without pins, "Loading air quality…" | First load only |
| Error (first load) | Error message and **Try again** button | |
| Error (background refresh) | Previous data stays visible | Stale data beats a blank screen; a stale warning is planned (#3) |
| Empty | "No readings yet…" | API just started and hasn't ingested |
| Ready | Pins, selected city card, ranking | Selection survives refreshes |
| Stations in the selected city | Sensor list below the city card. A row opens to show the hour, PM2.5 and source | Hidden if there are none or `/v1/stations` fails |
| Station without an AQI | Listed last, with the reason and its last hour | |

### Language and direction

- Order of precedence: `?lang=` in the URL, then the saved choice, then the browser language.
- Pressing the toggle saves the choice in `localStorage` (`saans:lang`). Opening a `?lang=` link doesn't change the saved choice. If storage is unavailable the app still works.
- Switching to Urdu sets `<html lang="ur" dir="rtl">`, swaps to the Nastaliq font and mirrors the layout.
- AQI numbers and units carry `dir="ltr"` so "500+" and "µg/m³" stay readable inside RTL text.

## 4. Release flow: code → users

See [CI_CD.md](CI_CD.md) for details.

```mermaid
flowchart LR
  PR[Pull request] --> CI{CI: commit check,<br/>typecheck, tests, build,<br/>Docker smoke test}
  CI -- red --> FIX[Fix and push]
  FIX --> CI
  CI -- green + review --> MERGE[Merge to main]
  MERGE --> CI2{CI on main}
  CI2 -- green --> CD[CD]
  CD --> IMG[API image → GHCR]
  CD --> PAGES[Web → GitHub Pages]
  IMG --> FLY[API → Fly.io]
  TAG[Tag vX.Y.Z] --> REL[Release: versioned image +<br/>GitHub Release notes]
```
