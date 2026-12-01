# Data and methodology

Saans is only useful if people can trust its numbers. This page explains exactly where they come from and how they're calculated.

## Sources

| Source | Type | Resolution | Update | Licence | Status |
| --- | --- | --- | --- | --- | --- |
| [CAMS global](https://atmosphere.copernicus.eu/) via [Open-Meteo](https://open-meteo.com/en/docs/air-quality-api) | Atmospheric model (analysis + forecast) | ~45 km grid, hourly | Several times a day | CC BY 4.0 | ✅ Live |
| [OpenAQ](https://openaq.org) | Aggregated ground sensors | Per station | Hourly | Varies by provider | 🛠️ #8 |
| EPD Punjab | Government monitors | Per station | Varies | To be confirmed | 🛠️ Planned |

### What "modelled" means

CAMS combines satellite observations, emission inventories and weather into a physics model of the atmosphere. It's very good at regional patterns, such as the smog band across Punjab in winter, and at day-to-day trends. It is **not** a measurement at a specific street. Values for cities closer together than the grid size, such as Islamabad and Rawalpindi, can be nearly identical.

The app and API say this wherever the data appears (`source.note`).

## Pipeline

1. Fetch hourly PM2.5 and PM10 for every city in one request, two days back.
2. Drop hours after "now" (those are forecasts), and drop negative or non-numeric values.
3. Store raw hourly concentrations. Never store AQI.
4. On each request, compute NowCast and AQI from the stored hours.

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

## Adding a source

See [CONTRIBUTING.md](../CONTRIBUTING.md#adding-a-data-source). In short: implement `AirQualitySource`, normalise to hourly UTC µg/m³, test without the network, and add the source and its licence to the table above.
