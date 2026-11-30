import type { CityReading, HistoryResponse, LatestResponse, SourceInfo } from '@saans/core';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { runIngest } from './ingest.js';
import type { AirQualitySource } from './sources/types.js';
import { ObservationStore } from './store.js';
import { TEST_CITIES, TEST_SOURCE_ID, hourlySeries } from './test-helpers.js';

const source: SourceInfo = {
  id: TEST_SOURCE_ID,
  name: 'Test source',
  attribution: 'Test data',
  url: 'https://example.com',
  note: 'Fake data for tests',
};

describe('API', () => {
  let store: ObservationStore;
  let app: FastifyInstance;

  beforeEach(async () => {
    store = new ObservationStore(':memory:');
    store.upsert(hourlySeries('lahore', 48, { pm25: 250, pm10: 300 }));
    store.upsert(hourlySeries('karachi', 48, { pm25: 30, pm10: null }));
    // gilgit intentionally has no data
    app = await buildApp({ store, cities: TEST_CITIES, source });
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
