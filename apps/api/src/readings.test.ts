import { describe, expect, it } from 'vitest';
import {
  STATION_MAX_AGE_HOURS,
  buildReading,
  buildStationReading,
  buildStationReadings,
  toHistoryPoint,
} from './readings.js';
import { toPublicStation } from './stations.js';
import { TEST_CITIES, TEST_STATIONS, hourlySeries, stationSeries } from './test-helpers.js';

const lahore = TEST_CITIES[0]!;
const campus = toPublicStation(TEST_STATIONS[0]!);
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

describe('buildStationReading', () => {
  /** Hours that vary a little, like a working sensor. */
  const varied = (id: string, pm25: number, hours = 12) =>
    stationSeries(id, hours, { pm25, pm10: null }, end).map((o, i) => ({ ...o, pm25: pm25 + (i % 2) }));
  const recent = varied('campus', 250);
  const hoursAfterEnd = (hours: number) => new Date(end.getTime() + hours * 3_600_000);

  it('computes a NowCast AQI from PM2.5 alone', () => {
    expect(buildStationReading(campus, recent, hoursAfterEnd(3))).toMatchObject({
      station: campus,
      status: 'current',
      aqi: 351,
      categoryId: 'hazardous',
      dominantPollutant: 'pm25',
      pm25: 250.5,
      pm10: null,
      observedAt: '2026-11-30T05:00:00.000Z',
    });
  });

  it('drops the AQI once the newest hour is too old, but keeps the time', () => {
    expect(buildStationReading(campus, recent, hoursAfterEnd(STATION_MAX_AGE_HOURS))?.status).toBe('current');
    expect(buildStationReading(campus, recent, hoursAfterEnd(STATION_MAX_AGE_HOURS + 0.1))).toMatchObject({
      status: 'stale',
      aqi: null,
      categoryId: null,
      pm25: null,
      observedAt: '2026-11-30T05:00:00.000Z',
    });
  });

  it('reports too few hours instead of guessing', () => {
    expect(buildStationReading(campus, recent.slice(0, 1), hoursAfterEnd(1))).toMatchObject({
      status: 'insufficient',
      aqi: null,
    });
  });

  it('returns null for a station that has never reported', () => {
    expect(buildStationReading(campus, [], end)).toBeNull();
  });

  it('gives no AQI to a sensor stuck on one value', () => {
    const stuck = (hours: number) => [
      ...stationSeries('campus', hours, { pm25: 80, pm10: null }, end),
      ...stationSeries('campus', 12 - hours, { pm25: 90, pm10: null }, hoursAfterEnd(-hours)),
    ];
    expect(buildStationReading(campus, stuck(5), hoursAfterEnd(1))?.status).toBe('current');
    expect(buildStationReading(campus, stuck(6), hoursAfterEnd(1))).toMatchObject({ status: 'suspect', aqi: null });
  });

  describe('next to other stations', () => {
    const neighbours = [90, 95, 100, 105, 110].map((pm25, i) => varied(`n${i}`, pm25));
    const statusAt = (pm25: number, others = neighbours, hours = 12) =>
      buildStationReading(campus, varied('campus', pm25, hours), hoursAfterEnd(1), others)?.status;

    it('gives no AQI to a sensor more than 4 times above or below them', () => {
      expect(statusAt(20)).toBe('suspect');
      expect(statusAt(450)).toBe('suspect');
    });

    it('keeps large differences that can be real', () => {
      expect(statusAt(37)).toBe('current');
      expect(statusAt(300)).toBe('current');
    });

    it('does not judge without enough neighbours or shared hours', () => {
      expect(statusAt(20, neighbours.slice(0, 3))).toBe('current');
      expect(statusAt(20, neighbours, 5)).toBe('current');
    });
  });

  it('compares only stations within 25 km', () => {
    const near = [90, 95, 100, 105].map((pm25, i) => ({ station: { ...campus, id: `n${i}` }, recent: varied(`n${i}`, pm25) }));
    const statusOf = (lat: number) =>
      buildStationReadings([{ station: { ...campus, lat }, recent: varied('campus', 20) }, ...near], hoursAfterEnd(1))[0]?.status;

    expect(statusOf(campus.lat + 0.1)).toBe('suspect');
    expect(statusOf(campus.lat + 0.5)).toBe('current');
  });
});

describe('toHistoryPoint', () => {
  it('adds a single-hour AQI', () => {
    const [o] = hourlySeries('lahore', 1, { pm25: 35.4, pm10: null }, end);
    expect(toHistoryPoint(o!)).toEqual({ time: o!.time, pm25: 35.4, pm10: null, aqi: 100 });
  });
});
