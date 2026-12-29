import type {
  CityReading,
  HistoryResponse,
  LatestResponse,
  SourceInfo,
  StationHistoryResponse,
  StationsResponse,
} from '@saans/core';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { runIngest, runStationIngest } from './ingest.js';
import type { AirQualitySource, StationSource } from './sources/types.js';
import { toPublicStation, type TrackedStation } from './stations.js';
import { ObservationStore } from './store.js';
import {
  TEST_CITIES,
  TEST_SOURCE_ID,
  TEST_STATIONS,
  TEST_STATION_SOURCE_ID,
  hourlySeries,
  stationSeries,
} from './test-helpers.js';

const source: SourceInfo = {
  id: TEST_SOURCE_ID,
  name: 'Test source',
  attribution: 'Test data',
  url: 'https://example.com',
  note: 'Fake data for tests',
};

const stationSource: SourceInfo = { ...source, id: TEST_STATION_SOURCE_ID, name: 'Test station source' };

describe('API', () => {
  let store: ObservationStore;
  let app: FastifyInstance;

  beforeEach(async () => {
    store = new ObservationStore(':memory:');
    store.upsert(hourlySeries('lahore', 48, { pm25: 250, pm10: 300 }));
    store.upsert(hourlySeries('karachi', 48, { pm25: 30, pm10: null }));
    // gilgit intentionally has no data
    app = await buildApp({ store, cities: TEST_CITIES, source, stationSource });
  });

  afterEach(async () => {
    await app.close();
    store.close();
  });

  it('GET / lists the endpoints', async () => {
    const res = await app.inject('/');
    expect(res.statusCode).toBe(200);
    expect(res.json().endpoints).toContain('GET /v1/latest');
  });

  it('GET /health reports stored data', async () => {
    const res = await app.inject('/health');
    expect(res.json()).toMatchObject({ status: 'ok', observations: 96, lastIngestAt: null });
  });

  it('GET /v1/cities returns every tracked city', async () => {
    const res = await app.inject('/v1/cities');
    expect(res.json().cities.map((c: { id: string }) => c.id)).toEqual(['lahore', 'karachi', 'gilgit']);
  });

  it('GET /v1/latest ranks cities with data from worst to best', async () => {
    const res = await app.inject('/v1/latest');
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toContain('max-age');

    const body = res.json<LatestResponse>();
    expect(body.sources).toEqual([source]);
    expect(body.readings.map((r) => [r.city.id, r.aqi, r.categoryId])).toEqual([
      ['lahore', 350, 'hazardous'],
      ['karachi', 90, 'moderate'],
    ]);
  });

  it('GET /v1/cities/:id returns one reading', async () => {
    const res = await app.inject('/v1/cities/karachi');
    expect(res.statusCode).toBe(200);
    expect(res.json<CityReading>()).toMatchObject({ aqi: 90, dominantPollutant: 'pm25', pm10: null });
  });

  it('GET /v1/cities/:id handles unknown cities, bad ids and missing data', async () => {
    expect((await app.inject('/v1/cities/atlantis')).statusCode).toBe(404);
    expect((await app.inject('/v1/cities/LAHORE')).statusCode).toBe(400);
    expect((await app.inject('/v1/cities/gilgit')).statusCode).toBe(503);
  });

  it('GET /v1/cities/:id/history defaults to 72 hours, oldest first', async () => {
    const res = await app.inject('/v1/cities/lahore/history');
    const body = res.json<HistoryResponse>();
    expect(body.hours).toBe(72);
    expect(body.points).toHaveLength(48);
    expect(body.points[0]!.time < body.points.at(-1)!.time).toBe(true);
    expect(body.points[0]).toMatchObject({ pm25: 250, pm10: 300, aqi: 350 });
  });

  it('GET /v1/cities/:id/history respects and validates ?hours', async () => {
    const res = await app.inject('/v1/cities/lahore/history?hours=6');
    // 6 hours back from "now" includes the current partial hour boundary → 6 or 7 points
    expect(res.json<HistoryResponse>().points.length).toBeGreaterThanOrEqual(6);
    expect(res.json<HistoryResponse>().points.length).toBeLessThanOrEqual(7);

    expect((await app.inject('/v1/cities/lahore/history?hours=0')).statusCode).toBe(400);
    expect((await app.inject('/v1/cities/lahore/history?hours=99999')).statusCode).toBe(400);
    expect((await app.inject('/v1/cities/atlantis/history')).statusCode).toBe(404);
  });
});

describe('station API', () => {
  const now = new Date('2026-11-30T08:10:00Z');
  const newest = new Date('2026-11-30T05:00:00Z');
  let store: ObservationStore;
  let app: FastifyInstance;

  beforeEach(async () => {
    store = new ObservationStore(':memory:');
    store.upsert(hourlySeries('lahore', 12, { pm25: 30, pm10: null }, newest));
    store.saveStations(TEST_STATIONS.map(toPublicStation));
    store.upsertStationObservations(
      stationSeries('campus', 24, { pm25: 250, pm10: null }, newest).map((o, i) => ({ ...o, pm25: 250 + (i % 2) })),
    );
    // rooftop intentionally has no data
    app = await buildApp({
      store,
      cities: TEST_CITIES,
      source,
      stationSource,
      now: () => now,
    });
  });

  afterEach(async () => {
    await app.close();
    store.close();
  });

  it('GET /v1/stations returns stations that have reported, with time and attribution', async () => {
    const res = await app.inject('/v1/stations');
    expect(res.statusCode).toBe(200);
    expect(res.headers['cache-control']).toContain('max-age');

    const body = res.json<StationsResponse>();
    expect(body.generatedAt).toBe(now.toISOString());
    expect(body.sources).toEqual([stationSource]);
    expect(body.readings).toHaveLength(1);
    expect(body.readings[0]).toMatchObject({
      status: 'current',
      aqi: 351,
      observedAt: newest.toISOString(),
      sourceId: TEST_STATION_SOURCE_ID,
    });
    expect(body.readings[0]!.station).toEqual(toPublicStation(TEST_STATIONS[0]!));
  });

  it('GET /v1/stations leaves out stations that have been silent for over a week', async () => {
    store.upsertStationObservations(
      stationSeries('rooftop', 3, { pm25: 40, pm10: 60 }, new Date(now.getTime() - 8 * 24 * 3_600_000)),
    );
    const body = (await app.inject('/v1/stations')).json<StationsResponse>();
    expect(body.readings.map((r) => r.station.id)).toEqual(['campus']);
    // Its history can still be asked for.
    expect((await app.inject('/v1/stations/rooftop/history?hours=720')).json().points).toHaveLength(3);
  });

  it('leaves the city reading and history unchanged by station data', async () => {
    const latest = (await app.inject('/v1/latest')).json<LatestResponse>();
    expect(latest.sources).toEqual([source]);
    expect(latest.readings.map((r) => [r.city.id, r.aqi, r.sourceId])).toEqual([['lahore', 90, TEST_SOURCE_ID]]);
  });

  it('GET /v1/stations/:id/history returns hourly values, oldest first', async () => {
    const body = (await app.inject('/v1/stations/campus/history?hours=6')).json<StationHistoryResponse>();
    expect(body).toMatchObject({ hours: 6, sourceId: TEST_STATION_SOURCE_ID, station: { id: 'campus' } });
    expect(body.points.map((p) => p.time)).toEqual([
      '2026-11-30T03:00:00.000Z',
      '2026-11-30T04:00:00.000Z',
      '2026-11-30T05:00:00.000Z',
    ]);
    expect(body.points.at(-1)).toMatchObject({ pm25: 250, pm10: null, aqi: 350 });
  });

  it('GET /v1/stations/:id/history handles silent and unknown stations and bad input', async () => {
    expect((await app.inject('/v1/stations/rooftop/history')).json<StationHistoryResponse>().points).toEqual([]);

    const unknown = await app.inject('/v1/stations/atlantis/history');
    expect(unknown.statusCode).toBe(404);
    expect(unknown.json()).toEqual({ error: 'Unknown station' });
    expect((await app.inject('/v1/stations/campus/history?hours=0')).statusCode).toBe(400);
  });

  it('GET /health counts station rows separately', async () => {
    expect((await app.inject('/health')).json()).toMatchObject({
      observations: 12,
      stationObservations: 24,
      lastStationIngestAt: null,
    });
  });
});

describe('runStationIngest', () => {
  const now = new Date('2026-11-30T06:10:00Z');
  let store: ObservationStore;
  beforeEach(() => void (store = new ObservationStore(':memory:')));
  afterEach(() => store.close());

  /** Records which stations are fetched. Each gets 3 hours, the last one ending at 05:00. */
  function fakeSource(stations: TrackedStation[], failing: string[] = []) {
    const fetched: string[] = [];
    const fake: StationSource = {
      info: stationSource,
      fetchStations: async () => stations,
      fetchObservations: async (wanted) =>
        wanted.flatMap((s) => {
          fetched.push(s.id);
          if (failing.includes(s.id)) throw new Error(`${s.id} is down`);
          return stationSeries(s.id, 3, { pm25: 10, pm10: null }, new Date('2026-11-30T04:00:00Z'));
        }),
    };
    return { fake, fetched };
  }
  const ingest = (source: StationSource) => runStationIngest(source, store, TEST_CITIES, () => now);

  it('saves the stations and their hours, with a timestamp of its own', async () => {
    const result = await ingest(fakeSource(TEST_STATIONS).fake);

    expect(result).toEqual({ stations: 2, fetched: 2, count: 6, failures: [] });
    expect(store.countStationObservations()).toBe(6);
    expect(store.station('campus')).toEqual(toPublicStation(TEST_STATIONS[0]!));
    expect(store.getMeta('lastStationIngestAt')).toBe(now.toISOString());
    expect(store.getMeta('lastIngestAt')).toBeNull();
  });

  it('fetches a station again only once it has finished another hour', async () => {
    await ingest(fakeSource(TEST_STATIONS).fake);
    const reportedAt = (lastReportedAt: string) => fakeSource([{ ...TEST_STATIONS[0]!, lastReportedAt }]);

    // 04:00-05:00 is stored. A report from 05:40 belongs to an hour that isn't over.
    for (const time of ['2026-11-30T05:00:00.000Z', '2026-11-30T05:40:00.000Z']) {
      const { fake, fetched } = reportedAt(time);
      expect(await ingest(fake)).toMatchObject({ stations: 1, fetched: 0 });
      expect(fetched).toEqual([]);
    }
    const { fake, fetched } = reportedAt('2026-11-30T06:00:00.000Z');
    await ingest(fake);
    expect(fetched).toEqual(['campus']);
  });

  it('stores the working stations when another one fails', async () => {
    const result = await ingest(fakeSource(TEST_STATIONS, ['campus']).fake);

    expect(result).toMatchObject({ fetched: 1, count: 3 });
    expect(result.failures).toEqual([{ stationId: 'campus', error: new Error('campus is down') }]);
    expect(store.getMeta('lastStationIngestAt')).toBe(now.toISOString());
  });

  it('does not record a run in which every station failed', async () => {
    const result = await ingest(fakeSource(TEST_STATIONS, ['campus', 'rooftop']).fake);
    expect(result.failures).toHaveLength(2);
    expect(store.getMeta('lastStationIngestAt')).toBeNull();
  });
});

describe('runIngest', () => {
  it('stores what the source returns and records the run time', async () => {
    const store = new ObservationStore(':memory:');
    const fake: AirQualitySource = {
      info: source,
      fetchObservations: async (cities) =>
        cities.flatMap((c) => hourlySeries(c.id, 3, { pm25: 10, pm10: 20 })),
    };
    const now = new Date('2026-11-30T06:00:00Z');

    const count = await runIngest(fake, store, TEST_CITIES, now);

    expect(count).toBe(9);
    expect(store.count()).toBe(9);
    expect(store.getMeta('lastIngestAt')).toBe(now.toISOString());
    store.close();
  });
});
