import type { City } from '@saans/core';
import type { AirQualitySource, StationSource } from './sources/types.js';
import { toPublicStation, type TrackedStation } from './stations.js';
import type { ObservationStore } from './store.js';

export const LAST_INGEST_KEY = 'lastIngestAt';
export const LAST_STATION_INGEST_KEY = 'lastStationIngestAt';

export async function runIngest(
  source: AirQualitySource,
  store: ObservationStore,
  cities: readonly City[],
  now: Date = new Date(),
): Promise<number> {
  const observations = await source.fetchObservations(cities);
  store.upsert(observations);
  store.setMeta(LAST_INGEST_KEY, now.toISOString());
  return observations.length;
}

const HOUR_MS = 3_600_000;

export interface StationIngestResult {
  /** Stations tracked upstream. */
  stations: number;
  /** Stations that had new hours to fetch. */
  fetched: number;
  /** Hourly rows stored. */
  count: number;
  failures: { stationId: string; error: unknown }[];
}

/** True when the station has finished at least one hour we haven't stored. */
function hasNewHour(station: TrackedStation, store: ObservationStore, sourceId: string): boolean {
  const newest = store.latestForStation(station.id, sourceId, 1)[0];
  if (!newest) return true;
  const storedUntil = Date.parse(newest.time) + HOUR_MS;
  const reportedHour = Math.floor(Date.parse(station.lastReportedAt) / HOUR_MS) * HOUR_MS;
  return reportedHour > storedUntil;
}

/**
 * Updates the station list, then fetches the stations that have something new.
 * Stations are fetched one by one, so one that fails doesn't block the others.
 */
export async function runStationIngest(
  source: StationSource,
  store: ObservationStore,
  cities: readonly City[],
  now: () => Date = () => new Date(),
): Promise<StationIngestResult> {
  const stations = await source.fetchStations(cities);
  store.saveStations(stations.map(toPublicStation));

  const due = stations.filter((s) => hasNewHour(s, store, source.info.id));
  const result: StationIngestResult = { stations: stations.length, fetched: 0, count: 0, failures: [] };

  for (const station of due) {
    try {
      result.count += store.upsertStationObservations(await source.fetchObservations([station]));
      result.fetched++;
    } catch (error) {
      result.failures.push({ stationId: station.id, error });
    }
  }

  if (result.fetched > 0 || due.length === 0) store.setMeta(LAST_STATION_INGEST_KEY, now().toISOString());
  return result;
}
