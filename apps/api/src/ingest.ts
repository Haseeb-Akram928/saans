import type { City } from '@saans/core';
import type { AirQualitySource } from './sources/types.js';
import type { ObservationStore } from './store.js';

export const LAST_INGEST_KEY = 'lastIngestAt';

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
