# Project tracker

What's done, what's in progress and what's next. **GitHub issues are the source of truth.** Update this page in the same PR that closes an issue.

Status: ✅ Done · 🔄 In progress / in review · ⬜ Not started · 🌱 Good first issue

## Progress

| Milestone | Goal | Done |
| --- | --- | --- |
| M0 · Foundation | Working map, API, tests, CI | 5 / 5 |
| M1 · Useful and shareable | Worth opening every day and worth sending to a friend | 1 / 6 |
| M2 · Trustworthy data | Sensor data, forecasts, wider coverage, reliable ingest | 0 / 5 |
| M3 · Platform and open data | Deployable, documented, downloadable | 2 / 7 |
| M4 · Reach | Saans shows up where people already are | 0 / 4 |

## M0 · Foundation ✅

| Item | Status | Done |
| --- | --- | --- |
| Core AQI library (EPA 2024 breakpoints, NowCast, EN/UR categories) | ✅ | 2026-11-30 |
| API with Open-Meteo ingestion and SQLite history | ✅ | 2026-11-30 |
| Map, ranking and city card with Urdu/RTL | ✅ | 2026-11-30 |
| Tests (82), CI, repo published | ✅ | 2026-11-30 |
| Docs, agent rules, CI/CD pipeline, Dockerfile ([#22](https://github.com/Haseeb-Akram928/saans/pull/22)) | ✅ | 2026-12-01 |

## M1 · Useful and shareable

| # | Item | Area | Status |
| --- | --- | --- | --- |
| [#1](https://github.com/Haseeb-Akram928/saans/issues/1) | 72-hour history chart in city card 🌱 | web | ⬜ |
| [#3](https://github.com/Haseeb-Akram928/saans/issues/3) | Stale-data warning 🌱 | web | ⬜ |
| [#4](https://github.com/Haseeb-Akram928/saans/issues/4) | Shareable city links 🌱 | web | ✅ #31 |
| [#20](https://github.com/Haseeb-Akram928/saans/issues/20) | Overlapping pins in Punjab 🌱 | web | ⬜ |
| [#2](https://github.com/Haseeb-Akram928/saans/issues/2) | "Use my location" | web | ⬜ |
| [#7](https://github.com/Haseeb-Akram928/saans/issues/7) | Installable PWA 🌱 | web | ⬜ |

## M2 · Trustworthy data

| # | Item | Area | Status |
| --- | --- | --- | --- |
| [#8](https://github.com/Haseeb-Akram928/saans/issues/8) | OpenAQ ground-sensor source | data, api | ⬜ |
| [#9](https://github.com/Haseeb-Akram928/saans/issues/9) | Forecast endpoint | data, api | ⬜ |
| [#10](https://github.com/Haseeb-Akram928/saans/issues/10) | More cities 🌱 | data | ⬜ |
| [#16](https://github.com/Haseeb-Akram928/saans/issues/16) | Report ingest failures on `/health` | api | ⬜ |
| [#19](https://github.com/Haseeb-Akram928/saans/issues/19) | Urdu text review 🌱 | docs | ⬜ |

## M3 · Platform and open data

| # | Item | Area | Status |
| --- | --- | --- | --- |
| [#21](https://github.com/Haseeb-Akram928/saans/issues/21) | GitHub Actions v5 🌱 | infra | ✅ #22 |
| [#15](https://github.com/Haseeb-Akram928/saans/issues/15) | Dockerfile and deploy guide | infra | ✅ #22 |
| [#13](https://github.com/Haseeb-Akram928/saans/issues/13) | OpenAPI docs 🌱 | api | ⬜ |
| [#14](https://github.com/Haseeb-Akram928/saans/issues/14) | Rate limiting 🌱 | api | ⬜ |
| [#11](https://github.com/Haseeb-Akram928/saans/issues/11) | CSV export 🌱 | data, api | ⬜ |
| [#12](https://github.com/Haseeb-Akram928/saans/issues/12) | Nightly dataset snapshot | data, infra | ⬜ |
| [#17](https://github.com/Haseeb-Akram928/saans/issues/17) | Playwright smoke test | infra, web | ⬜ |

## M4 · Reach

| # | Item | Area | Status |
| --- | --- | --- | --- |
| [#5](https://github.com/Haseeb-Akram928/saans/issues/5) | Open Graph share images | api | ⬜ |
| [#6](https://github.com/Haseeb-Akram928/saans/issues/6) | Embeddable widget | web | ⬜ |
| [#18](https://github.com/Haseeb-Akram928/saans/issues/18) | Telegram alert bot | api | ⬜ |
| — | Launch post (r/lahore, r/pakistan, Show HN) after first deploy | outreach | ⬜ |

## Suggested order

1. ~~**#21, #15**~~ (done in #22). Next: deploy using [DEPLOYMENT.md](DEPLOYMENT.md), so there's a live link.
2. **#1, ~~#4~~, #3**: make the app worth sharing (#4 done in #31).
3. **#14, #13**: protect and document the public API before announcing it.
4. Launch post.
5. **#8, #10, #11**: deeper data for people who come back.

## Work log

Add one line per day you work on Saans.

| Date | What changed | Issues / PR |
| --- | --- | --- |
| 2026-11-30 | Project created: core, API, web, tests, CI. Repo published, 21 issues filed | — |
| 2026-12-01 | Docs (architecture, app flow, API, data, CI/CD, deployment, tracker), CLAUDE.md, commit-message guard, CI/CD pipeline, Dockerfile, ingest timeout fix. First CD run green: API image published to GHCR | #15, #21, PR #22 |
| 2026-12-04 | Shareable city links: selected city and language kept in the URL; first web tests | #4, PR #31 |
