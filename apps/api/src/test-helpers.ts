import type { City } from '@saans/core';
import type { HourlyValues, Observation, StationObservation } from './sources/types.js';
import type { TrackedStation } from './stations.js';

export const TEST_SOURCE_ID = 'test-source';
export const TEST_STATION_SOURCE_ID = 'test-station-source';

export const TEST_STATIONS: TrackedStation[] = [
  {
    id: 'campus',
    cityId: 'lahore',
    name: 'Campus sensor',
    nameUr: 'کیمپس سینسر',
    lat: 31.57,
    lon: 74.31,
    instrument: 'Test instrument',
    isReferenceMonitor: false,
    attribution: 'Test owner (CC BY 4.0)',
    url: 'https://example.com/campus',
    lastReportedAt: '2026-11-30T05:00:00.000Z',
    locationId: 1,
    sensors: { pm25: 11 },
    reportsHourlyMeans: false,
  },
  {
    id: 'rooftop',
    cityId: 'lahore',
    name: 'Rooftop sensor',
    nameUr: 'چھت کا سینسر',
    lat: 31.5,
    lon: 74.3,
    instrument: 'Test instrument',
    isReferenceMonitor: false,
    attribution: 'Test owner (CC BY 4.0)',
    url: 'https://example.com/rooftop',
    lastReportedAt: '2026-11-30T05:00:00.000Z',
    locationId: 2,
    sensors: { pm25: 21, pm10: 22 },
    reportsHourlyMeans: false,
  },
];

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
  return hourlyValues(TEST_SOURCE_ID, hours, values, end).map((v) => ({ cityId, ...v }));
}

/** Like `hourlySeries`, for a ground station. */
export function stationSeries(
  stationId: string,
  hours: number,
  values: { pm25: number | null; pm10: number | null },
  end: Date = new Date(),
): StationObservation[] {
  return hourlyValues(TEST_STATION_SOURCE_ID, hours, values, end).map((v) => ({ stationId, ...v }));
}

function hourlyValues(
  sourceId: string,
  hours: number,
  values: { pm25: number | null; pm10: number | null },
  end: Date,
): HourlyValues[] {
  const endHour = new Date(end);
  endHour.setUTCMinutes(0, 0, 0);
  return Array.from({ length: hours }, (_, i) => ({
    sourceId,
    time: new Date(endHour.getTime() - i * 3_600_000).toISOString(),
    ...values,
  }));
}
