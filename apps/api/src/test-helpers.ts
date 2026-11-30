import type { City } from '@saans/core';
import type { Observation } from './sources/types.js';

export const TEST_SOURCE_ID = 'test-source';

export const TEST_CITIES: City[] = [
  { id: 'lahore', name: 'Lahore', nameUr: 'لاہور', province: 'Punjab', lat: 31.55, lon: 74.34 },
  { id: 'karachi', name: 'Karachi', nameUr: 'کراچی', province: 'Sindh', lat: 24.86, lon: 67 },
  { id: 'gilgit', name: 'Gilgit', nameUr: 'گلگت', province: 'Gilgit-Baltistan', lat: 35.92, lon: 74.31 },
];

/** `hours` consecutive hourly observations ending at the start of the current hour. */
export function hourlySeries(
  cityId: string,
  hours: number,
  values: { pm25: number | null; pm10: number | null },
  end: Date = new Date(),
): Observation[] {
  const endHour = new Date(end);
  endHour.setUTCMinutes(0, 0, 0);
  return Array.from({ length: hours }, (_, i) => ({
    cityId,
    sourceId: TEST_SOURCE_ID,
    time: new Date(endHour.getTime() - i * 3_600_000).toISOString(),
    ...values,
  }));
}
