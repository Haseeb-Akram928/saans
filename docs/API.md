# API reference

Base URL (local): `http://localhost:8787`. The production URL will be added here after the first deploy.

## Conventions

- **Format:** JSON, UTF-8. Urdu text is plain Unicode.
- **CORS:** open to all origins (`GET` only).
- **Caching:** data endpoints send `Cache-Control: public, max-age=300`. Upstream data changes hourly, so polling more than every 5–10 minutes gains nothing.
- **Times:** ISO 8601 in UTC, e.g. `2026-11-30T16:00:00.000Z`. Hourly values are labelled with the **start** of the hour.
- **Units:** PM2.5 and PM10 in µg/m³. AQI is the US EPA index (0–500).
- **Versioning:** everything lives under `/v1`. Within v1 we only make additive changes (new fields, new endpoints). Breaking changes would go to `/v2`.
- **Rate limits:** none yet (#14). Please be kind.

TypeScript types for every response are in [`packages/core/src/types.ts`](../packages/core/src/types.ts).

## Errors

| Status | When | Body |
| --- | --- | --- |
| `400` | Invalid path or query parameter | Fastify validation error: `{ "statusCode": 400, "code": "FST_ERR_VALIDATION", "error": "Bad Request", "message": "…" }` |
| `404` | Unknown city or station id | `{ "error": "Unknown city" }` or `{ "error": "Unknown station" }` |
| `503` | City exists but has no recent data yet | `{ "error": "No recent data for this city yet" }` |

## Endpoints

### `GET /v1/latest`

Current reading for every city that has data, **worst first**.

```json
{
  "generatedAt": "2026-11-30T16:34:12.004Z",
  "sources": [
    {
      "id": "open-meteo-cams",
      "name": "CAMS global forecast via Open-Meteo",
      "attribution": "Copernicus Atmosphere Monitoring Service (CAMS), served by Open-Meteo.com (CC BY 4.0)",
      "url": "https://open-meteo.com/en/docs/air-quality-api",
      "note": "Modelled city-wide estimates on a ~45 km grid, not street-level sensor readings."
    }
  ],
  "readings": [
    {
      "city": { "id": "faisalabad", "name": "Faisalabad", "nameUr": "فیصل آباد", "province": "Punjab", "lat": 31.4504, "lon": 73.135 },
      "aqi": 500,
      "categoryId": "hazardous",
      "dominantPollutant": "pm25",
      "exceedsScale": true,
      "pm25": 329.2,
      "pm10": 330.2,
      "observedAt": "2026-11-30T16:00:00.000Z",
      "sourceId": "open-meteo-cams"
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `aqi` | Overall AQI, the higher of the PM2.5 and PM10 AQIs, from NowCast concentrations |
| `categoryId` | `good`, `moderate`, `usg`, `unhealthy`, `very-unhealthy` or `hazardous` |
| `dominantPollutant` | `pm25` or `pm10`, whichever produced `aqi` |
| `exceedsScale` | `true` when the concentration is above the top of the AQI scale. `aqi` is then 500; read `pm25`/`pm10` for the real level |
| `pm25`, `pm10` | NowCast concentrations (µg/m³), rounded to 0.1. `null` if missing |
| `observedAt` | Most recent hour used |

### `GET /v1/cities`

All tracked cities, including ones without data yet.

```json
{ "cities": [ { "id": "lahore", "name": "Lahore", "nameUr": "لاہور", "province": "Punjab", "lat": 31.5497, "lon": 74.3436 } ] }
```

### `GET /v1/cities/:id`

One `CityReading` (same shape as an item in `readings` above).

| Param | Rules |
| --- | --- |
| `id` | Lowercase letters, digits and `-`, max 64 chars. See `/v1/cities` |

Errors: `400` (bad id), `404` (unknown city), `503` (no data yet).

### `GET /v1/cities/:id/history`

Hourly values, **oldest first**, for charts and analysis.

| Query | Default | Rules |
| --- | --- | --- |
| `hours` | `72` | Integer, 1–720 (30 days) |

```json
{
  "city": { "id": "lahore", "name": "Lahore", "nameUr": "لاہور", "province": "Punjab", "lat": 31.5497, "lon": 74.3436 },
  "hours": 6,
  "sourceId": "open-meteo-cams",
  "points": [
    { "time": "2026-11-30T11:00:00.000Z", "pm25": 121.1, "pm10": 122, "aqi": 197 },
    { "time": "2026-11-30T12:00:00.000Z", "pm25": 159.3, "pm10": 160.2, "aqi": 234 }
  ]
}
```

`aqi` here is the **single-hour** AQI, not NowCast, so it moves faster than the headline number.

### `GET /v1/stations`

Current reading for every **ground station** in Pakistan that reported in the last 7 days, by name. These are measurements at one spot. They are separate from the modelled city readings and never affect them.

```json
{
  "generatedAt": "2026-12-29T15:56:56.132Z",
  "sources": [ { "id": "openaq", "name": "Ground sensors via OpenAQ", "attribution": "…", "url": "https://openaq.org", "note": "…" } ],
  "readings": [
    {
      "station": {
        "id": "openaq-6135351",
        "cityId": "lahore",
        "name": "Hiking & Mountaineering Club GCU Lahore",
        "nameUr": "ہائیکنگ اینڈ ماؤنٹینیئرنگ کلب جی سی یو لاہور",
        "lat": 31.5741,
        "lon": 74.308,
        "instrument": "AirVisual",
        "isReferenceMonitor": false,
        "attribution": "Pakistan Air Quality Initiative (PAQI پاکی), via Hawanama and OpenAQ (CC BY 4.0)",
        "url": "https://explore.openaq.org/locations/6135351"
      },
      "status": "current",
      "aqi": 359,
      "categoryId": "hazardous",
      "dominantPollutant": "pm25",
      "exceedsScale": false,
      "pm25": 254.9,
      "pm10": null,
      "observedAt": "2026-12-29T12:00:00.000Z",
      "sourceId": "openaq"
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `status` | `current`: has an AQI. `stale`: the newest hour started more than 6 hours ago. `insufficient`: too few recent hours for NowCast. `suspect`: the sensor is stuck or very different from its neighbours ([rules](DATA_AND_METHODOLOGY.md#ground-stations)) |
| `aqi`, `categoryId`, `dominantPollutant`, `pm25`, `pm10` | As for cities, but `null` unless `status` is `current`. `pm10` is also `null` when the station doesn't measure it |
| `observedAt` | Start of the most recent hour the station reported. Show it next to the value: stations can be hours behind |
| `station.cityId` | The nearest tracked city within 25 km, or `null` |
| `station.nameUr` | Urdu name, or `null` when nobody has added one. Show `name` instead |
| `station.attribution` | Owner, provider and licence. **Show this wherever you use the reading** |
| `station.isReferenceMonitor` | `false` for low-cost sensors |

`readings` is empty until the server has an OpenAQ key (`OPENAQ_API_KEY`) and has fetched data.

### `GET /v1/stations/:id/history`

Hourly values from one station, **oldest first**. Takes the same `hours` query and returns the same `points` as the city history, with `station` instead of `city`. Hours the station didn't report are left out.

Stations that stopped reporting drop out of the list, but their history stays here.

Errors: `400` (bad id or `hours`), `404` (unknown station, or no OpenAQ data fetched yet).

### `GET /health`

For uptime monitors and container health checks. Not cached.

```json
{
  "status": "ok",
  "observations": 1040,
  "lastIngestAt": "2026-11-30T16:33:56.358Z",
  "stationObservations": 4174,
  "lastStationIngestAt": "2026-11-30T16:33:57.120Z"
}
```

`lastStationIngestAt` is `null` until at least one station has been fetched, for example when `OPENAQ_API_KEY` isn't set.

### `GET /`

Lists the endpoints and the data sources: `source` for cities and `stationSource` for ground stations.

## Postman collection

[`docs/postman/`](postman) has a Postman collection with 21 requests, tests for every endpoint and for the `400` and `404` errors, and saved example responses. The `503` error is a saved example only, because it needs an empty database.

1. In Postman, choose **Import** and add both files: `saans.postman_collection.json` and `saans-local.postman_environment.json`.
2. Select the **Saans (local)** environment.
3. Start the API with `npm run dev` and wait a few seconds for the first data.
4. Open the **Saans API** collection, choose **Run**, and keep the requests in order.

| Variable | Default | Use it to… |
| --- | --- | --- |
| `baseUrl` | `http://localhost:8787` | test another server |
| `maxResponseMs` | `1000` | set the slowest response you accept |
| `cityId` | `lahore` | choose a city. **Latest readings** replaces it with the city that has the worst air |
| `historyHours` | `24` | choose the history window (1–720) |
| `stationId` | `openaq-6135351` | choose a ground station. **Ground stations** replaces it with the first one listed |

## Examples

```bash
# Worst city right now
curl -s http://localhost:8787/v1/latest | jq '.readings[0] | {city: .city.name, aqi}'

# Lahore's last 24 hours as CSV-ish lines
curl -s "http://localhost:8787/v1/cities/lahore/history?hours=24" \
  | jq -r '.points[] | [.time, .pm25, .aqi] | @csv'
```

```ts
import type { LatestResponse } from '@saans/core';

const res = await fetch('http://localhost:8787/v1/latest');
const data = (await res.json()) as LatestResponse;
console.log(data.readings.map((r) => `${r.city.name}: ${r.aqi}`));
```
