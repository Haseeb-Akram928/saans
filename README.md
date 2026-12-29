<div align="center">

# Saans · سانس

**Open air-quality map, API and dataset for Pakistan.**

Live AQI for 16 cities · English & اردو · free public API · historical data you can download

[![CI](https://github.com/Haseeb-Akram928/saans/actions/workflows/ci.yml/badge.svg)](https://github.com/Haseeb-Akram928/saans/actions/workflows/ci.yml)
[![CD](https://github.com/Haseeb-Akram928/saans/actions/workflows/cd.yml/badge.svg)](https://github.com/Haseeb-Akram928/saans/actions/workflows/cd.yml)
[![CodeQL](https://github.com/Haseeb-Akram928/saans/actions/workflows/codeql.yml/badge.svg)](https://github.com/Haseeb-Akram928/saans/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

</div>

---

Every winter, Lahore ranks among the most polluted cities on Earth. Schools close, flights are delayed and hospitals fill up, yet the data people need is scattered across different websites, apps and government notices. Most of it is English-only and none of it is easy to build on.

**Saans** (Urdu for *breath*) puts it in one place:

- 🗺️ **A live map** of air quality across Pakistan, colour-coded with the official US AQI scale
- 🇵🇰 **English and Urdu**, including health advice for each AQI band
- 🔌 **A free JSON API** that anyone can build apps, bots and dashboards on
- 📈 **An hourly historical record**, stored so researchers and journalists can look back

<!-- Add a screenshot once deployed: ![Saans screenshot](docs/screenshot.png) -->

## Quick start

Requires **Node.js 24+** (uses the built-in `node:sqlite`).

```bash
git clone https://github.com/Haseeb-Akram928/saans.git
cd saans
npm install
npm run dev
```

- Web app: http://localhost:5173
- API: http://localhost:8787

The API pulls fresh data on startup and every 30 minutes. No API keys are needed.

| Command | What it does |
| --- | --- |
| `npm run dev` | API and web app with hot reload |
| `npm test` | All unit and API tests (Vitest) |
| `npm run typecheck` | TypeScript across every package |
| `npm run build` | Production builds |
| `npm run ingest -w @saans/api` | Run one ingest and exit (for cron jobs) |

## API

Base URL (local): `http://localhost:8787`. Every response is JSON and CORS is open.

| Endpoint | Description |
| --- | --- |
| `GET /v1/latest` | Current AQI for every city, worst first |
| `GET /v1/cities` | Tracked cities with coordinates and Urdu names |
| `GET /v1/cities/:id` | Current AQI for one city, e.g. `/v1/cities/lahore` |
| `GET /v1/cities/:id/history?hours=72` | Hourly PM2.5, PM10 and AQI (1–720 hours) |
| `GET /v1/stations` | Current reading from ground stations, separate from the city estimates |
| `GET /v1/stations/:id/history?hours=72` | Hourly values from one ground station |
| `GET /health` | Ingest status and row count |

<details>
<summary>Example: <code>GET /v1/cities/lahore</code></summary>

```json
{
  "city": { "id": "lahore", "name": "Lahore", "nameUr": "لاہور", "province": "Punjab", "lat": 31.5497, "lon": 74.3436 },
  "aqi": 312,
  "categoryId": "hazardous",
  "dominantPollutant": "pm25",
  "exceedsScale": false,
  "pm25": 236.4,
  "pm10": 301.2,
  "observedAt": "2026-11-30T15:00:00.000Z",
  "sourceId": "open-meteo-cams"
}
```

</details>

TypeScript types for every response live in [`packages/core/src/types.ts`](packages/core/src/types.ts). To try the API in Postman, see [Postman collection](docs/API.md#postman-collection).

## How the AQI is calculated

- **Scale:** US EPA AQI with the [PM2.5 breakpoints revised in 2024](https://www.epa.gov/system/files/documents/2024-02/pm-naaqs-air-quality-index-fact-sheet.pdf).
- **Averaging:** EPA **NowCast** over the last 12 hours, the same method AirNow uses, so the number reacts when smog rolls in.
- **Overall AQI:** the higher of the PM2.5 and PM10 AQIs. The response says which one dominates.
- **Above 500:** Lahore regularly goes off the scale. These readings are reported as 500 with `exceedsScale: true` and the raw concentration, not an invented number.

All of this is in [`packages/core`](packages/core/src) and covered by tests.

## Data sources and limitations

| Source | Type | Coverage | Status |
| --- | --- | --- | --- |
| [CAMS via Open-Meteo](https://open-meteo.com/en/docs/air-quality-api) | Atmospheric model | Global, ~45 km grid | ✅ Live |
| [OpenAQ](https://openaq.org) | Low-cost ground sensors | About 150 stations across Pakistan, mostly PM2.5. Owners include the Pakistan Air Quality Initiative (PAQI) and The Urban Unit, via Hawanama and AirGradient. CC BY 4.0 | 🧪 Needs a free API key |
| EPD Punjab | Government monitors | Lahore and Punjab | 🛠️ Planned |
| PurpleAir / community sensors | Low-cost sensors | Neighbourhood-level | 🛠️ Planned |

**Please read this:** the first source is a *model*, not a sensor network. It gives a good estimate of city-wide conditions and trends, but it cannot tell Gulberg apart from Shahdara. The app says this on every page. Ground stations are listed separately, with the time and source of each measurement, and never change a city's number.

## Project structure

```
saans/
├── packages/core   AQI maths, NowCast, categories (EN/UR), shared API types
├── apps/api        Fastify API, SQLite store, ingestion from upstream sources
└── apps/web        React + Leaflet map, Urdu/English UI
```

Adding a data source means implementing one interface ([`AirQualitySource`](apps/api/src/sources/types.ts)). See [CONTRIBUTING.md](CONTRIBUTING.md).

## Documentation

| | |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Components, data model, design decisions |
| [App flow](docs/APP_FLOW.md) | Ingestion, API requests and the user journey, with diagrams |
| [API reference](docs/API.md) | Every endpoint, field and error |
| [Data & methodology](docs/DATA_AND_METHODOLOGY.md) | Sources, AQI breakpoints, NowCast, limitations |
| [CI/CD](docs/CI_CD.md) | What runs on every PR and what deploys when |
| [Deployment](docs/DEPLOYMENT.md) | Docker, Fly.io and GitHub Pages |
| [Tracker](docs/TRACKER.md) | Milestones and progress |

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md) and the [tracker](docs/TRACKER.md). Highlights:

- [ ] 72-hour history chart per city
- [ ] OpenAQ ground-sensor source
- [ ] Forecast: "what will tomorrow look like?"
- [ ] Downloadable CSV dataset and nightly snapshots
- [ ] Embeddable widget for news and school websites
- [ ] Telegram/WhatsApp alerts when AQI crosses a threshold

## Deploying

The API ships as a Docker image (published to GHCR on every green commit) and runs well on Fly.io with a volume for the SQLite file. The web app is static and deploys to GitHub Pages. Step-by-step guide: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Contributing

Contributions of every size are welcome: a new city, an Urdu wording fix, a data source, a test. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the issues labelled **good first issue**.

## License

[MIT](LICENSE). Air-quality data belongs to its providers. CAMS data is © Copernicus / ECMWF, served under CC BY 4.0 by Open-Meteo.
