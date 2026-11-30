import { describe, expect, it } from 'vitest';
import { buildReading, toHistoryPoint } from './readings.js';
import { TEST_CITIES, hourlySeries } from './test-helpers.js';

const lahore = TEST_CITIES[0]!;
const end = new Date('2026-11-30T05:00:00Z');

describe('buildReading', () => {
  it('computes a NowCast AQI from recent hours', () => {
    const recent = hourlySeries('lahore', 12, { pm25: 250, pm10: 300 }, end);
    const reading = buildReading(lahore, recent);

    expect(reading).toMatchObject({
      aqi: 350,
      categoryId: 'hazardous',
      dominantPollutant: 'pm25',
      exceedsScale: false,
      pm25: 250,
      pm10: 300,
      observedAt: '2026-11-30T05:00:00.000Z',
    });
  });

  it('reacts quickly when the air suddenly gets worse', () => {
    const recent = [
      ...hourlySeries('lahore', 1, { pm25: 200, pm10: null }, end),
      ...hourlySeries('lahore', 11, { pm25: 20, pm10: null }, new Date(end.getTime() - 3_600_000)),
    ];
    const reading = buildReading(lahore, recent)!;
    // A plain 12-hour average would be 35 µg/m³ (AQI ~100). NowCast weights the latest hour heavily.
    expect(reading.pm25).toBeGreaterThan(100);
  });

  it('places observations by time so gaps are respected', () => {
    // Only hours 0 and 2 exist; NowCast still needs 2 of the 3 most recent, so this works.
    const all = hourlySeries('lahore', 3, { pm25: 50, pm10: null }, end);
    const reading = buildReading(lahore, [all[0]!, all[2]!]);
    expect(reading?.pm25).toBe(50);
  });

  it('returns null without enough recent data', () => {
    expect(buildReading(lahore, [])).toBeNull();
    expect(buildReading(lahore, hourlySeries('lahore', 1, { pm25: 50, pm10: 50 }, end))).toBeNull();
  });
});

describe('toHistoryPoint', () => {
  it('adds a single-hour AQI', () => {
    const [o] = hourlySeries('lahore', 1, { pm25: 35.4, pm10: null }, end);
    expect(toHistoryPoint(o!)).toEqual({ time: o!.time, pm25: 35.4, pm10: null, aqi: 100 });
  });
});
