# Roadmap and issue backlog

Each item below is sized for **one focused session (a day or less)**. File them as GitHub issues and work through roughly one a day. That makes steady, real progress on your contribution graph, and the ones marked 🌱 are good first issues for new contributors.

## Product

1. **72-hour history chart in the city card** 🌱
   Fetch `/v1/cities/:id/history?hours=72` when a city is selected and draw a small bar or area chart coloured by AQI band.
2. **"Use my location"**
   Ask for geolocation and select the nearest tracked city.
3. **Stale-data warning** 🌱
   If `observedAt` is more than 3 hours old, show a notice on the card.
4. **Shareable city links** 🌱
   Sync the selected city to the URL (`?city=lahore`) so links open the right city.
5. **Open Graph share images**
   Generate an image like "Lahore · AQI 412 · Hazardous" per city for WhatsApp and Twitter/X previews.
6. **Embeddable widget**
   A small `/embed/:city` page that news and school sites can drop in with an `<iframe>`.
7. **Installable PWA** 🌱
   Add a manifest and service worker so the app can be installed and opens offline with the last data.

## Data

8. **OpenAQ ground-sensor source**
   Implement `AirQualitySource` for the OpenAQ v3 API (free key). Show sensor stations as separate map points.
9. **Forecast endpoint**
   Keep the CAMS forecast hours that are currently dropped and serve them from `/v1/cities/:id/forecast`.
10. **Add more cities** 🌱
    Mardan, Larkana, Rahim Yar Khan, Dera Ismail Khan, Gwadar, Muzaffarabad, Skardu and others.
11. **CSV export** 🌱
    `GET /v1/cities/:id/history.csv` for spreadsheets and research.
12. **Nightly dataset snapshot**
    A GitHub Action that runs an ingest and publishes a dated CSV/Parquet file as a release asset.

## Platform

13. **OpenAPI docs** 🌱
    Add `@fastify/swagger` and serve interactive docs at `/docs`.
14. **Rate limiting** 🌱
    Add `@fastify/rate-limit` to the public API.
15. **Dockerfile and deploy guide**
    A small production image plus a step-by-step guide for Fly.io or Railway with a persistent volume.
16. **Ingest health alerts**
    Track failed ingests and expose them on `/health`. Optionally notify via Telegram.
17. **End-to-end smoke test**
    A Playwright test that loads the map, switches to Urdu and selects a city.

## Outreach

18. **Telegram alert bot**
    Users subscribe to a city and get a message when AQI crosses 150, 200 or 300.
19. **Urdu copy review** 🌱
    Ask a native speaker to review every Urdu string and the health advice.
20. **Launch post**
    Write about why you built Saans. Post to r/lahore, r/pakistan, Pakistani tech Twitter/X and Show HN, ideally during smog season.
