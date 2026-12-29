# Changelog

All notable changes to Saans are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Documentation: architecture, app flow, API reference, data and methodology, CI/CD, deployment, project tracker.
- `CLAUDE.md` with rules for AI coding agents, including no AI attribution in commits.
- Commit-message guard: `.githooks/commit-msg` strips AI attribution lines, and CI rejects commits that contain them.
- CI/CD pipeline: Docker smoke test in CI; CD publishes the API image to GHCR and optionally deploys to GitHub Pages and Fly.io; tag-based releases; CodeQL; Dependabot.
- Production Dockerfile for the API and `fly.toml`.
- `SECURITY.md`, `CODE_OF_CONDUCT.md`, pull request template.
- Shareable city links: the selected city and language are kept in the URL (`?city=karachi`, `?lang=ur`), and opening such a link selects that city. Unknown cities fall back to the worst one.
- Web app tests (Vitest), run by `npm test`.
- Postman collection and local environment for the API, with tests and example responses (`docs/postman/`).
- Ground stations: about 150 low-cost sensors across Pakistan, found automatically on OpenAQ. They have their own tables, endpoints (`/v1/stations`, `/v1/stations/:id/history`) and list in the app, and never change city readings. Stale, stuck or unbelievable sensors get no AQI. Needs a free `OPENAQ_API_KEY`.

### Changed
- The language is saved only when the language button is pressed, so opening a `?lang=` link doesn't change the reader's saved preference.
- GitHub Actions updated to `actions/checkout@v5` and `actions/setup-node@v5`.
- Web build accepts `VITE_BASE` for hosting under a sub-path.

### Fixed
- `npm run dev` and `npm run ingest` now load `apps/api/.env`, as `.env.example` says.
- Ingestion no longer fails with `ETIMEDOUT` on slow links or networks that return unroutable IPv6 addresses (such as Docker Desktop). Node's per-address connection attempt timeout is raised from 250 ms to 2 s.

## [0.1.0] - 2026-11-30

### Added
- `@saans/core`: US EPA AQI (2024 PM breakpoints), NowCast, AQI categories with English and Urdu advice, shared API types.
- `@saans/api`: Fastify REST API (`/v1/latest`, `/v1/cities`, `/v1/cities/:id`, `/v1/cities/:id/history`, `/health`), SQLite history store, Open-Meteo (CAMS) ingestion for 16 cities.
- `@saans/web`: Leaflet map, city ranking and detail card, English/Urdu with right-to-left layout.
- 82 tests, CI, contributing guide, roadmap, issue templates.

[Unreleased]: https://github.com/Haseeb-Akram928/saans/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/Haseeb-Akram928/saans/releases/tag/v0.1.0
