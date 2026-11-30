import type { City, SourceInfo } from '@saans/core';
import type { AirQualitySource, Observation } from './types.js';

const ENDPOINT = 'https://air-quality-api.open-meteo.com/v1/air-quality';

export const OPEN_METEO_INFO: SourceInfo = {
  id: 'open-meteo-cams',
  name: 'CAMS global forecast via Open-Meteo',
  attribution: 'Copernicus Atmosphere Monitoring Service (CAMS), served by Open-Meteo.com (CC BY 4.0)',
  url: 'https://open-meteo.com/en/docs/air-quality-api',
  note: 'Modelled city-wide estimates on a ~45 km grid, not street-level sensor readings.',
};

interface OpenMeteoLocation {
  latitude: number;
  longitude: number;
  hourly?: {
    time: string[];
    pm2_5?: (number | null)[];
    pm10?: (number | null)[];
  };
}

interface OpenMeteoError {
  error: true;
  reason: string;
}

export function buildUrl(cities: readonly City[], pastDays: number): string {
  const params = new URLSearchParams({
    latitude: cities.map((c) => c.lat).join(','),
    longitude: cities.map((c) => c.lon).join(','),
    hourly: 'pm2_5,pm10',
    past_days: String(pastDays),
    forecast_days: '1',
    timezone: 'UTC',
  });
  return `${ENDPOINT}?${params.toString()}`;
}

function toNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * Open-Meteo returns one object for a single location and an array (in request order)
 * for several. Hours later than `now` are forecasts and are dropped.
 */
export function parseResponse(body: unknown, cities: readonly City[], now: Date): Observation[] {
  if (body && typeof body === 'object' && (body as OpenMeteoError).error === true) {
    throw new Error(`Open-Meteo error: ${(body as OpenMeteoError).reason}`);
  }

  const locations = (Array.isArray(body) ? body : [body]) as OpenMeteoLocation[];
  if (locations.length !== cities.length) {
    throw new Error(`Open-Meteo returned ${locations.length} locations for ${cities.length} cities`);
  }

  const nowMs = now.getTime();
  const observations: Observation[] = [];

  locations.forEach((location, index) => {
    const city = cities[index]!;
    const hourly = location?.hourly;
    if (!hourly || !Array.isArray(hourly.time)) {
      throw new Error(`Open-Meteo response for ${city.id} has no hourly data`);
    }

    hourly.time.forEach((rawTime, i) => {
      // Times come back like "2026-11-30T05:00" in the requested (UTC) timezone.
      const timeMs = Date.parse(`${rawTime}:00Z`);
      if (Number.isNaN(timeMs) || timeMs > nowMs) return;

      const pm25 = toNumberOrNull(hourly.pm2_5?.[i]);
      const pm10 = toNumberOrNull(hourly.pm10?.[i]);
      if (pm25 === null && pm10 === null) return;

      observations.push({
        cityId: city.id,
        sourceId: OPEN_METEO_INFO.id,
        time: new Date(timeMs).toISOString(),
        pm25,
        pm10,
      });
    });
  });

  return observations;
}

export interface OpenMeteoOptions {
  fetchImpl?: typeof fetch;
  /** Days of history to request on each run. Upserts make overlap harmless. */
  pastDays?: number;
  now?: () => Date;
  timeoutMs?: number;
}

export function createOpenMeteoSource(options: OpenMeteoOptions = {}): AirQualitySource {
  const { fetchImpl = fetch, pastDays = 2, now = () => new Date(), timeoutMs = 20_000 } = options;

  return {
    info: OPEN_METEO_INFO,
    async fetchObservations(cities) {
      if (cities.length === 0) return [];

      const response = await fetchImpl(buildUrl(cities, pastDays), {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const body: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const reason = (body as Partial<OpenMeteoError> | null)?.reason ?? response.statusText;
        throw new Error(`Open-Meteo request failed (${response.status}): ${reason}`);
      }

      return parseResponse(body, cities, now());
    },
  };
}
