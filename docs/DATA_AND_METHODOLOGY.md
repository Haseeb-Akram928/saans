# Data and methodology

Saans is only useful if people can trust its numbers. This page explains exactly where they come from and how they're calculated.

## Sources

| Source | Type | Resolution | Update | Licence | Status |
| --- | --- | --- | --- | --- | --- |
| [CAMS global](https://atmosphere.copernicus.eu/) via [Open-Meteo](https://open-meteo.com/en/docs/air-quality-api) | Atmospheric model (analysis + forecast) | ~45 km grid, hourly | Several times a day | CC BY 4.0 | ✅ Live |
| [OpenAQ](https://openaq.org) | Aggregated ground sensors | Per station | Hourly | Per station, see [Ground stations](#ground-stations) | 🧪 Needs an API key (#8) |
| EPD Punjab | Government monitors | Per station | Varies | To be confirmed | 🛠️ Planned |

### What "modelled" means

CAMS combines satellite observations, emission inventories and weather into a physics model of the atmosphere. It's very good at regional patterns, such as the smog band across Punjab in winter, and at day-to-day trends. It is **not** a measurement at a specific street. Values for cities closer together than the grid size, such as Islamabad and Rawalpindi, can be nearly identical.

The app and API say this wherever the data appears (`source.note`).

### Ground stations

Saans finds stations by itself: every fixed station in Pakistan on OpenAQ that

- measures PM2.5 or PM10 in µg/m³,
- reported in the last 7 days, and
- has a licence that allows redistribution (CC BY 4.0, CC0 or US public domain).

In December 2026 that was 148 stations, all of them low-cost sensors: 99 AirVisual units via Hawanama and 49 AirGradient units. Each station is shown under the nearest tracked city within 25 km. The 29 that are further away are in the API with `cityId: null`.

**A station is not the city.** A station measures the air at one spot, and the model estimates a whole city, so the two can be far apart. On 28–29 December 2026 the [GCU Lahore station](https://explore.openaq.org/locations/6135351) averaged 270 µg/m³ of PM2.5 over 18 reported hours. The model gave 94 µg/m³ for Lahore over the same hours. That doesn't show which is closer to the truth: one is a low-cost sensor, the other covers a ~45 km grid cell. Station data is stored in its own table and is **never** averaged into a city reading or ranking.

**When a station gets no AQI:**

| `status` | Rule |
| --- | --- |
| `stale` | The newest hour started more than 6 hours ago |
| `insufficient` | NowCast needs 2 of the 3 most recent hours |
| `suspect` | PM2.5 was exactly the same for the last 6 hours, **or** the station was more than 4 times above or below its neighbours |

For the neighbour check, each hour is compared with the median of the other stations within 25 km in that same hour, so a city-wide smog spike isn't flagged. It needs at least 4 neighbours and 6 shared hours, and uses the median ratio.

The limits come from two days of data from all stations. Working sensors never repeated a value for more than 3 hours. The largest difference we believe is real was 2.7 times: a low station in Sialkot had a second device beside it that agreed. The limits are loose on purpose, because hiding a true reading is as bad as showing a false one. Flagged hours stay in the history.

**Known issues:**

- Values are shown as OpenAQ publishes them. Saans applies no correction for humidity or sensor type. At the 11 spots where both kinds of device report side by side, AirGradient units read 19–34% higher than AirVisual ones, so compare stations of different kinds with care.
- Nobody has checked where the sensors are mounted. A sensor indoors would read low.
- For about 30 Hawanama stations, OpenAQ's hourly endpoint always fails. Their raw values are already hourly means, so Saans collects the latest one on each run instead. Their history has no backfill and can have gaps.
- Hawanama data has arrived 3 hours late or more.

## Pipeline

1. Fetch hourly PM2.5 and PM10 for every city in one request, two days back.
2. Drop hours after "now" (those are forecasts), and drop negative or non-numeric values.
3. Store raw hourly concentrations. Never store AQI.
4. On each request, compute NowCast and AQI from the stored hours.

Ground stations follow the same steps. Hours still in progress and values above 2,000 µg/m³ are dropped, and a response with the wrong pollutant or unit is rejected.

## AQI

We use the **US EPA Air Quality Index** with the PM2.5 breakpoints revised in February 2024 ([EPA fact sheet](https://www.epa.gov/system/files/documents/2024-02/pm-naaqs-air-quality-index-fact-sheet.pdf)). Pakistan has no official real-time index with published breakpoints, and the US AQI is what most apps people in Pakistan already use (IQAir, AirVisual) show.

### Breakpoints

| AQI | Category | PM2.5 (µg/m³) | PM10 (µg/m³) |
| --- | --- | --- | --- |
| 0–50 | Good | 0.0–9.0 | 0–54 |
| 51–100 | Moderate | 9.1–35.4 | 55–154 |
| 101–150 | Unhealthy for sensitive groups | 35.5–55.4 | 155–254 |
| 151–200 | Unhealthy | 55.5–125.4 | 255–354 |
| 201–300 | Very unhealthy | 125.5–225.4 | 355–424 |
| 301–500 | Hazardous | 225.5–325.4 | 425–604 |

### Formula

Concentrations are **truncated** first (PM2.5 to 0.1, PM10 to an integer), then:

```
AQI = (I_high − I_low) / (C_high − C_low) × (C − C_low) + I_low
```

rounded to the nearest integer, where `C_low…C_high` is the band containing `C` and `I_low…I_high` its AQI range.

**Overall AQI** is the higher of the PM2.5 and PM10 AQIs, and `dominantPollutant` says which one it was.

### Above the scale

The EPA scale ends at 500. Lahore and Faisalabad regularly exceed it in winter. Rather than extrapolate a made-up number like "AQI 900", Saans reports `aqi: 500`, `exceedsScale: true` and the real concentration. The UI shows **500+**.

## NowCast

A plain 24-hour average reacts too slowly when smog rolls in at night. AirNow and most real-time AQI sites use the EPA **NowCast** for particulates, and so does Saans.

Given the last 12 hourly concentrations `c₁…c₁₂` (`c₁` = most recent):

1. Require at least 2 of the 3 most recent hours; otherwise there is no reading.
2. `w* = c_min / c_max` over the available hours.
3. `w = max(w*, 0.5)`.
4. `NowCast = Σ wⁱ⁻¹ · cᵢ / Σ wⁱ⁻¹` over available hours. Missing hours keep their position, so later hours get the right weight.

When air is steady, `w` is close to 1 and NowCast is close to a 12-hour average. When it changes fast, `w` drops toward 0.5 and recent hours dominate.

`/v1/latest` and `/v1/cities/:id` use NowCast. `/history` returns single-hour AQI per point.

## Health advice

Advice text for each band, in English and Urdu, lives in [`packages/core/src/categories.ts`](../packages/core/src/categories.ts). It follows the general EPA guidance for each band. It is **not medical advice**, and official advisories from the Punjab government or the National Disaster Management Authority (NDMA) take priority. A native-speaker review of the Urdu text is tracked in #19.

## Known limitations

- Modelled data can't show neighbourhood differences or local events such as a nearby fire.
- Only PM2.5 and PM10 are used. Ozone, NO₂ and SO₂ are not yet included.
- Coordinates are approximate city centres.
- History starts when your instance first ingested, plus two days of backfill.

## Improving stations

New OpenAQ stations appear without a code change. To add an Urdu name for one, put it in `STATION_NAMES_UR` in [`apps/api/src/stations.ts`](../apps/api/src/stations.ts).

## Adding a source

See [CONTRIBUTING.md](../CONTRIBUTING.md#adding-a-data-source). In short: implement `AirQualitySource`, normalise to hourly UTC µg/m³, test without the network, and add the source and its licence to the table above.
