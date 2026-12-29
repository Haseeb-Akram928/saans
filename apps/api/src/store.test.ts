import type { Station } from '@saans/core';
import { afterEach, describe, expect, it } from 'vitest';
import { ObservationStore } from './store.js';
import { toPublicStation } from './stations.js';
import { TEST_SOURCE_ID, TEST_STATIONS, TEST_STATION_SOURCE_ID, hourlySeries, stationSeries } from './test-helpers.js';

describe('ObservationStore', () => {
  let store: ObservationStore;
  afterEach(() => store?.close());

  it('upserts without duplicating hours', () => {
    store = new ObservationStore(':memory:');
    const end = new Date('2026-11-30T05:00:00Z');

    store.upsert(hourlySeries('lahore', 3, { pm25: 100, pm10: 200 }, end));
    store.upsert(hourlySeries('lahore', 3, { pm25: 150, pm10: 250 }, end));

    expect(store.count()).toBe(3);
    expect(store.latest('lahore', TEST_SOURCE_ID, 1)[0]).toMatchObject({ pm25: 150, pm10: 250 });
  });

  it('returns the newest rows first, and ranges oldest first', () => {
    store = new ObservationStore(':memory:');
    const end = new Date('2026-11-30T05:00:00Z');
    store.upsert(hourlySeries('lahore', 5, { pm25: 1, pm10: 1 }, end));

    expect(store.latest('lahore', TEST_SOURCE_ID, 2).map((o) => o.time)).toEqual([
      '2026-11-30T05:00:00.000Z',
      '2026-11-30T04:00:00.000Z',
    ]);
    expect(store.since('lahore', TEST_SOURCE_ID, new Date('2026-11-30T03:00:00Z')).map((o) => o.time)).toEqual([
      '2026-11-30T03:00:00.000Z',
      '2026-11-30T04:00:00.000Z',
      '2026-11-30T05:00:00.000Z',
    ]);
  });

  it('keeps cities and sources separate', () => {
    store = new ObservationStore(':memory:');
    store.upsert(hourlySeries('lahore', 2, { pm25: 1, pm10: 1 }));
    store.upsert(hourlySeries('karachi', 2, { pm25: 1, pm10: 1 }));

    expect(store.latest('lahore', TEST_SOURCE_ID, 10)).toHaveLength(2);
    expect(store.latest('lahore', 'other-source', 10)).toHaveLength(0);
  });

  it('upserts and reads station rows', () => {
    store = new ObservationStore(':memory:');
    const end = new Date('2026-11-30T05:00:00Z');

    store.upsertStationObservations(stationSeries('campus', 3, { pm25: 100, pm10: null }, end));
    store.upsertStationObservations(stationSeries('campus', 3, { pm25: 150, pm10: null }, end));
    store.upsertStationObservations(stationSeries('rooftop', 3, { pm25: 1, pm10: 1 }, end));

    expect(store.countStationObservations()).toBe(6);
    expect(store.latestForStation('campus', TEST_STATION_SOURCE_ID, 2)).toEqual([
      { stationId: 'campus', sourceId: TEST_STATION_SOURCE_ID, time: '2026-11-30T05:00:00.000Z', pm25: 150, pm10: null },
      { stationId: 'campus', sourceId: TEST_STATION_SOURCE_ID, time: '2026-11-30T04:00:00.000Z', pm25: 150, pm10: null },
    ]);
    expect(
      store.sinceForStation('campus', TEST_STATION_SOURCE_ID, new Date('2026-11-30T04:00:00Z')).map((o) => o.time),
    ).toEqual(['2026-11-30T04:00:00.000Z', '2026-11-30T05:00:00.000Z']);
  });

  it('keeps stations out of city data, even when the ids match', () => {
    store = new ObservationStore(':memory:');
    store.upsertStationObservations(stationSeries('lahore', 3, { pm25: 1, pm10: 1 }));

    expect(store.count()).toBe(0);
    expect(store.latest('lahore', TEST_STATION_SOURCE_ID, 10)).toEqual([]);
  });

  it('saves stations, updates their details and lists the ones with recent data', () => {
    store = new ObservationStore(':memory:');
    const [campus, rooftop] = TEST_STATIONS.map(toPublicStation) as [Station, Station];
    store.saveStations([campus, rooftop]);
    store.saveStations([{ ...campus, name: 'Renamed', cityId: null, nameUr: null }]);

    expect(store.station('campus')).toEqual({ ...campus, name: 'Renamed', cityId: null, nameUr: null });
    expect(store.station('rooftop')).toEqual(rooftop);
    expect(store.station('atlantis')).toBeNull();

    store.upsertStationObservations(stationSeries('rooftop', 1, { pm25: 1, pm10: 1 }, new Date('2026-11-30T05:00:00Z')));
    const active = (since: string) => store.activeStations(TEST_STATION_SOURCE_ID, new Date(since)).map((s) => s.id);
    expect(active('2026-11-30T05:00:00Z')).toEqual(['rooftop']);
    expect(active('2026-11-30T06:00:00Z')).toEqual([]);
  });

  it('stores metadata', () => {
    store = new ObservationStore(':memory:');
    expect(store.getMeta('lastIngestAt')).toBeNull();
    store.setMeta('lastIngestAt', 'a');
    store.setMeta('lastIngestAt', 'b');
    expect(store.getMeta('lastIngestAt')).toBe('b');
  });
});
