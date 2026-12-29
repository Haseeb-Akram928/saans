import type { City, SourceInfo } from '@saans/core';
import { STATION_NAMES_UR, nearestCityId, type TrackedStation } from '../stations.js';
import type { StationObservation, StationSource } from './types.js';

const ENDPOINT = 'https://api.openaq.org/v3';
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** OpenAQ's documented maximum page size. Enough for 41 days of hourly values. */
const PAGE_LIMIT = 1000;
const MAX_LOCATION_PAGES = 5;

/** A station that has been silent for longer than this isn't tracked. */
export const STATION_MAX_SILENCE_DAYS = 7;

/** Licences that allow redistribution. Stations under anything else are skipped. */
const OPEN_LICENCES = new Set(['CC BY 4.0', 'CC0 1.0', 'US Public Domain']);

/** Owner names OpenAQ shows when it doesn't know the owner. */
const PLACEHOLDER_OWNERS = new Set(['unknown person', 'openaq admin']);

/** Providers whose raw values are hourly means, stamped with the end of the hour. */
const HOURLY_MEAN_PROVIDERS = new Set(['Hawanama']);

/** The free tier allows 60 requests a minute. */
const MIN_INTERVAL_MS = 1_100;
const MAX_RATE_LIMIT_WAIT_MS = 60_000;

export const OPENAQ_INFO: SourceInfo = {
  id: 'openaq',
  name: 'Ground sensors via OpenAQ',
  attribution: 'OpenAQ and the station owners. Each station lists its own attribution and licence.',
  url: 'https://openaq.org',
  note: 'Measured at one spot by a single sensor, not a city-wide value. Low-cost sensors can read high in humid air.',
};

/** The parts of OpenAQ's `HourlyData` we use. See https://api.openaq.org/openapi.json */
interface OpenAqHour {
  value?: number | null;
  parameter?: { name?: string; units?: string };
  period?: { datetimeFrom?: { utc?: string } | null } | null;
}

/** The parts of OpenAQ's `Latest` we use. */
interface OpenAqLatest {
  value?: number | null;
  datetime?: { utc?: string };
  sensorsId?: number;
}

/** The parts of OpenAQ's `Location` we use. */
interface OpenAqLocation {
  id: number;
  name?: string | null;
  isMobile?: boolean;
  isMonitor?: boolean;
  owner?: { name?: string } | null;
  provider?: { name?: string } | null;
  coordinates?: { latitude?: number | null; longitude?: number | null } | null;
  instruments?: { name?: string }[] | null;
  sensors?: { id: number; parameter?: { name?: string; units?: string } }[] | null;
  licenses?: { name?: string; attribution?: { name?: string | null } | null; dateTo?: string | null }[] | null;
  datetimeLast?: { utc?: string } | null;
}

type Pollutant = 'pm25' | 'pm10';

/** NFKC folds the two Unicode micro signs (U+00B5, U+03BC) and the superscript. */
function isMicrograms(units: string | undefined): boolean {
  return units?.normalize('NFKC') === '\u03bcg/m3';
}

export function buildLocationsUrl(page: number): string {
  return `${ENDPOINT}/locations?${new URLSearchParams({ iso: 'PK', limit: String(PAGE_LIMIT), page: String(page) })}`;
}

function attributionFor(location: OpenAqLocation, licence: string, licensor: string | null | undefined): string {
  const provider = location.provider?.name?.trim() || 'OpenAQ contributors';
  const owner = (licensor ?? location.owner?.name)?.trim();
  if (!owner || owner === provider || PLACEHOLDER_OWNERS.has(owner.toLowerCase())) {
    return `${provider}, via OpenAQ (${licence})`;
  }
  return `${owner}, via ${provider} and OpenAQ (${licence})`;
}

/** Turns a location into a station, or null if we can't or shouldn't use it. */
export function parseLocation(location: OpenAqLocation, cities: readonly City[], now: Date): TrackedStation | null {
  if (location.isMobile) return null;

  const lastMs = Date.parse(location.datetimeLast?.utc ?? '');
  if (Number.isNaN(lastMs) || now.getTime() - lastMs > STATION_MAX_SILENCE_DAYS * DAY_MS) return null;

  const licence = location.licenses?.find(
    (l) => OPEN_LICENCES.has(l.name ?? '') && (!l.dateTo || Date.parse(l.dateTo) >= now.getTime()),
  );
  if (!licence?.name) return null;

  const { latitude: lat, longitude: lon } = location.coordinates ?? {};
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;

  const sensorFor = (pollutant: Pollutant) =>
    location.sensors?.find((s) => s.parameter?.name === pollutant && isMicrograms(s.parameter.units))?.id;
  const pm25 = sensorFor('pm25');
  const pm10 = sensorFor('pm10');
  if (pm25 === undefined && pm10 === undefined) return null;

  const id = `openaq-${location.id}`;
  return {
    id,
    cityId: nearestCityId({ lat, lon }, cities),
    name: location.name?.replace(/\s+/g, ' ').trim() || `Station ${location.id}`,
    nameUr: STATION_NAMES_UR[id] ?? null,
    lat,
    lon,
    instrument: location.instruments?.map((i) => i.name).filter(Boolean).join(', ') || 'Unknown',
    isReferenceMonitor: location.isMonitor === true,
    attribution: attributionFor(location, licence.name, licence.attribution?.name),
    url: `https://explore.openaq.org/locations/${location.id}`,
    lastReportedAt: new Date(lastMs).toISOString(),
    locationId: location.id,
    sensors: { ...(pm25 !== undefined && { pm25 }), ...(pm10 !== undefined && { pm10 }) },
    reportsHourlyMeans: HOURLY_MEAN_PROVIDERS.has(location.provider?.name ?? ''),
  };
}

export function buildLatestUrl(locationId: number): string {
  return `${ENDPOINT}/locations/${locationId}/latest`;
}

/** Far above any real hour. Catches error codes such as 9999 without touching extreme smog. */
const MAX_PLAUSIBLE = 2_000;

function isConcentration(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= MAX_PLAUSIBLE;
}

export function buildUrl(sensorId: number, from: Date, to: Date): string {
  const params = new URLSearchParams({
    datetime_from: from.toISOString(),
    datetime_to: to.toISOString(),
    limit: String(PAGE_LIMIT),
  });
  return `${ENDPOINT}/sensors/${sensorId}/hours?${params.toString()}`;
}

/**
 * Hourly means for one sensor, keyed by the start of the hour.
 * Drops hours that haven't finished, and missing, negative, non-numeric or impossibly high values.
 */
export function parseHours(body: unknown, pollutant: Pollutant, from: Date, now: Date): Map<string, number> {
  const results = (body as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) throw new Error('OpenAQ response has no results');

  const hours = new Map<string, number>();
  let outsideWindow = 0;

  for (const hour of results as OpenAqHour[]) {
    // A wrong sensor id would otherwise be stored as the wrong pollutant without anyone noticing.
    const { name, units } = hour.parameter ?? {};
    if (name !== pollutant || !isMicrograms(units)) {
      throw new Error(`OpenAQ returned ${name} in ${units}, expected ${pollutant} in µg/m³`);
    }

    const startMs = Date.parse(hour.period?.datetimeFrom?.utc ?? '');
    if (Number.isNaN(startMs)) continue;
    if (startMs < from.getTime() - HOUR_MS) {
      outsideWindow++;
      continue;
    }
    if (startMs + HOUR_MS > now.getTime()) continue;

    const { value } = hour;
    if (!isConcentration(value)) continue;

    const start = new Date(startMs);
    start.setUTCMinutes(0, 0, 0);
    hours.set(start.toISOString(), value);
  }

  // Results come oldest first, so an ignored date filter would look like a sensor with no recent data.
  if (results.length > 0 && outsideWindow === results.length) {
    throw new Error('OpenAQ returned only hours from before the requested period');
  }
  return hours;
}

/** The last hour of a station that reports hourly means, keyed like `parseHours`. */
export function parseLatest(body: unknown, sensorId: number, now: Date): Map<string, number> {
  const results = (body as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) throw new Error('OpenAQ response has no results');

  const latest = (results as OpenAqLatest[]).find((r) => r.sensorsId === sensorId);
  const endMs = Date.parse(latest?.datetime?.utc ?? '');
  // Anything not stamped on the hour isn't an hourly mean.
  if (Number.isNaN(endMs) || endMs % HOUR_MS !== 0 || endMs > now.getTime()) return new Map();
  return isConcentration(latest?.value)
    ? new Map([[new Date(endMs - HOUR_MS).toISOString(), latest.value]])
    : new Map();
}

class OpenAqHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export interface OpenAqOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
  /** Days of history to request on each run. Upserts make overlap harmless. */
  pastDays?: number;
  now?: () => Date;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export function createOpenAqSource(options: OpenAqOptions): StationSource {
  const {
    apiKey,
    fetchImpl = fetch,
    pastDays = 2,
    now = () => new Date(),
    timeoutMs = 20_000,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = options;

  let nextRequestAt = 0;

  /** GETs JSON, spaced out to stay under the rate limit. Waits and retries once if we still hit it. */
  async function getJson(url: string, what: string, retry = true): Promise<unknown> {
    const wait = nextRequestAt - now().getTime();
    if (wait > 0) await sleep(wait);
    nextRequestAt = now().getTime() + MIN_INTERVAL_MS;

    const response = await fetchImpl(url, {
      headers: { accept: 'application/json', 'x-api-key': apiKey },
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Errors can come back as plain text.
    const body: unknown = await response.json().catch(() => null);
    if (response.ok) return body;

    if (response.status === 429 && retry) {
      const resetMs = Number(response.headers.get('x-ratelimit-reset')) * 1000;
      await sleep(resetMs > 0 ? Math.min(resetMs, MAX_RATE_LIMIT_WAIT_MS) : MAX_RATE_LIMIT_WAIT_MS);
      return getJson(url, what, false);
    }
    const { message, detail } = (body ?? {}) as { message?: unknown; detail?: unknown };
    const reason = [message, detail].find((r) => typeof r === 'string') ?? response.statusText;
    throw new OpenAqHttpError(`OpenAQ request for ${what} failed (${response.status}): ${reason}`, response.status);
  }

  async function fetchSensor(station: TrackedStation, pollutant: Pollutant, from: Date, to: Date) {
    const sensorId = station.sensors[pollutant];
    if (sensorId === undefined) return new Map<string, number>();
    try {
      const body = await getJson(buildUrl(sensorId, from, to), `sensor ${sensorId}`);
      return parseHours(body, pollutant, from, to);
    } catch (error) {
      // For some sensors OpenAQ's hourly endpoint always answers 500 while its latest value works.
      // If that value is an hourly mean, the history still builds up, one hour per run.
      if (!station.reportsHourlyMeans || !(error instanceof OpenAqHttpError) || error.status < 500) throw error;
      const body = await getJson(buildLatestUrl(station.locationId), `location ${station.locationId}`);
      return parseLatest(body, sensorId, to);
    }
  }

  async function fetchStation(station: TrackedStation, from: Date, to: Date): Promise<StationObservation[]> {
    const pm25 = await fetchSensor(station, 'pm25', from, to);
    const pm10 = await fetchSensor(station, 'pm10', from, to);

    return [...new Set([...pm25.keys(), ...pm10.keys()])].sort().map((time) => ({
      stationId: station.id,
      sourceId: OPENAQ_INFO.id,
      time,
      pm25: pm25.get(time) ?? null,
      pm10: pm10.get(time) ?? null,
    }));
  }

  return {
    info: OPENAQ_INFO,

    async fetchStations(cities) {
      const stations: TrackedStation[] = [];
      for (let page = 1; page <= MAX_LOCATION_PAGES; page++) {
        const body = await getJson(buildLocationsUrl(page), 'stations');
        const results = (body as { results?: unknown } | null)?.results;
        if (!Array.isArray(results)) throw new Error('OpenAQ response has no results');
        for (const location of results as OpenAqLocation[]) {
          const station = parseLocation(location, cities, now());
          if (station) stations.push(station);
        }
        if (results.length < PAGE_LIMIT) break;
      }
      return stations;
    },

    async fetchObservations(stations) {
      const to = now();
      const from = new Date(to.getTime() - pastDays * DAY_MS);
      const observations: StationObservation[] = [];
      for (const station of stations) observations.push(...(await fetchStation(station, from, to)));
      return observations;
    },
  };
}
