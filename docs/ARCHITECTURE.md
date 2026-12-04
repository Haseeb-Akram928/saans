# Architecture

Saans has three parts that live in one npm-workspaces monorepo: a shared **core** library, an **API** service that also ingests data, and a static **web** app.

```mermaid
flowchart LR
  subgraph Upstream
    OM[Open-Meteo<br/>CAMS model]
    FUT[OpenAQ, EPD Punjab,<br/>PurpleAir — planned]
  end

  subgraph API["apps/api (Node 24, Fastify)"]
    ING[Ingest worker<br/>every 30 min]
    DB[(SQLite<br/>observations + meta)]
    RT[REST routes<br/>/v1/*]
  end

  CORE[[packages/core<br/>AQI · NowCast · categories · types]]

  subgraph Clients
    WEB[apps/web<br/>React + Leaflet]
    EXT[Third-party apps,<br/>bots, researchers]
  end

  OM --> ING
  FUT -.-> ING
  ING --> DB
  DB --> RT
  RT --> WEB
  RT --> EXT
  CORE -. used by .-> RT
  CORE -. used by .-> WEB
```

## Components

### `packages/core`

Pure TypeScript with no runtime dependencies. Everything here is deterministic and fully unit-tested.

| File | Responsibility |
| --- | --- |
| `aqi.ts` | Concentration → AQI using US EPA breakpoints (2024 revision); overall AQI = worst pollutant |
| `nowcast.ts` | EPA NowCast weighted average over the last 12 hours |
| `categories.ts` | The six AQI bands: range, official colour, label and health advice in English and Urdu |
| `types.ts` | The public API contract (`City`, `CityReading`, `LatestResponse`, …), shared by API and web |

Core is consumed as built output (`dist/`), so root scripts run `npm run build:core` first.

### `apps/api`

A single Node process that does two jobs:

1. **Ingestion.** On start and then every `INGEST_INTERVAL_MINUTES` (default 30), `runIngest` asks each data source for hourly observations and upserts them into SQLite.
2. **Serving.** Fastify routes read from SQLite, compute readings with core, and return JSON.

| File | Responsibility |
| --- | --- |
| `server.ts` | Process entry: config, store, ingest timer, graceful shutdown |
| `app.ts` | `buildApp()` — routes, validation schemas, CORS, cache headers. Pure function of its dependencies, so tests use `app.inject()` |
| `sources/types.ts` | `AirQualitySource` interface every upstream provider implements |
| `sources/open-meteo.ts` | First source: one batched request for all cities, drops forecast hours |
| `store.ts` | `ObservationStore` on `node:sqlite` (no native build step) |
| `readings.ts` | Turns stored hours into a `CityReading` (NowCast + AQI + category) |
| `ingest.ts`, `ingest-once.ts` | Ingest logic and a one-shot CLI for cron jobs |
| `cities.ts` | Tracked cities with Urdu names and coordinates |

### `apps/web`

A static single-page app built with Vite. No router, no state library: one `App` component holds `lang`, the fetched data and the selected city. The selected city and language are mirrored in the URL (`?city=lahore&lang=ur`) so links can be shared.

| File | Responsibility |
| --- | --- |
| `App.tsx` | Data loading, refresh timer, language/RTL switching, layout |
| `components/AqiMap.tsx` | Leaflet map with AQI pins, fit-to-cities, keep selection in view |
| `components/CityCard.tsx` | Selected city: AQI, band, advice, PM values |
| `components/CityList.tsx` | Ranking, worst first |
| `components/Legend.tsx` | AQI colour scale |
| `i18n.ts` | English/Urdu strings and relative time formatting |
| `url-state.ts` | Read and write `?city=` and `?lang=`, fall back to the worst city |

## Data model

SQLite file at `DB_PATH` (default `./data/saans.db`), WAL mode.

```sql
CREATE TABLE observations (
  city_id   TEXT NOT NULL,   -- e.g. 'lahore'
  source_id TEXT NOT NULL,   -- e.g. 'open-meteo-cams'
  time      TEXT NOT NULL,   -- start of hour, ISO 8601 UTC: 2026-11-30T05:00:00.000Z
  pm25      REAL,            -- µg/m³, NULL when missing
  pm10      REAL,            -- µg/m³, NULL when missing
  PRIMARY KEY (city_id, source_id, time)
);

CREATE TABLE meta (
  key   TEXT PRIMARY KEY,    -- e.g. 'lastIngestAt'
  value TEXT NOT NULL
);
```

- Only **raw hourly concentrations** are stored. AQI and NowCast are computed on read, so a methodology fix applies to all history immediately.
- Times are stored as ISO strings in a fixed format, so string comparison equals time comparison.
- The composite primary key makes ingestion idempotent: re-fetching overlapping days just updates rows.
- Rows grow by about 16 cities × 24 hours ≈ 400 per day per source, roughly 150k per year. SQLite handles that easily.

## Key decisions

| Decision | Why | Revisit when |
| --- | --- | --- |
| Monorepo with npm workspaces | One PR can change the API contract and both sides of it; shared types stop drift | Never, probably |
| `node:sqlite` instead of Postgres | Zero ops, single file, easy backups, no native module to compile on Windows | Multiple API instances or heavy analytics queries |
| Ingest inside the API process | One thing to deploy and monitor | Many sources or slow upstreams; then split into a worker |
| Compute AQI on read | History stays raw; method changes are free | Read latency matters at scale (add a cache) |
| Modelled data first (CAMS) | Free, keyless, covers every city today | Sensor sources land (#8) |
| Cap AQI at 500 with `exceedsScale` | The EPA scale ends at 500; inventing numbers above it misleads | Never |
| Hand-rolled i18n | Two languages, ~20 strings; a library adds more than it saves | Third language or plurals |
| Leaflet + OpenStreetMap tiles | Free, no API key, well known | Traffic outgrows OSM's tile policy |

## Testing strategy

- **Core:** table-driven unit tests against EPA breakpoints and hand-computed NowCast values.
- **API:** source parsing with fixtures and injected `fetch`; store tests on `:memory:`; route tests with `app.inject()`. No test touches the network.
- **Web:** type-checked; end-to-end smoke test planned (#17).
- **Container:** CI builds the Docker image and checks `/health` on every PR.
