import type { City } from '@saans/core';
import { describe, expect, it, vi } from 'vitest';
import { OPEN_METEO_INFO, buildUrl, createOpenMeteoSource, parseResponse } from './open-meteo.js';

const lahore: City = { id: 'lahore', name: 'Lahore', nameUr: 'لاہور', province: 'Punjab', lat: 31.55, lon: 74.34 };
const karachi: City = { id: 'karachi', name: 'Karachi', nameUr: 'کراچی', province: 'Sindh', lat: 24.86, lon: 67 };

const now = new Date('2026-11-30T02:30:00Z');

function location(pm25: (number | null)[], pm10: (number | null)[]) {
  return {
    latitude: 0,
    longitude: 0,
    hourly: {
      time: ['2026-11-30T00:00', '2026-11-30T01:00', '2026-11-30T02:00', '2026-11-30T03:00'],
      pm2_5: pm25,
      pm10,
    },
  };
}

describe('buildUrl', () => {
  it('requests every city in one call, in UTC', () => {
    const url = new URL(buildUrl([lahore, karachi], 2));
    expect(url.searchParams.get('latitude')).toBe('31.55,24.86');
    expect(url.searchParams.get('longitude')).toBe('74.34,67');
    expect(url.searchParams.get('hourly')).toBe('pm2_5,pm10');
    expect(url.searchParams.get('past_days')).toBe('2');
    expect(url.searchParams.get('timezone')).toBe('UTC');
  });
});

describe('parseResponse', () => {
  it('maps each location to its city in request order and drops future hours', () => {
    const body = [location([200, 210, 220, 999], [300, 310, 320, 999]), location([30, 31, 32, 99], [60, 61, 62, 99])];

    const observations = parseResponse(body, [lahore, karachi], now);

    expect(observations).toHaveLength(6);
    expect(observations[0]).toEqual({
      cityId: 'lahore',
      sourceId: OPEN_METEO_INFO.id,
      time: '2026-11-30T00:00:00.000Z',
      pm25: 200,
      pm10: 300,
    });
    expect(observations.filter((o) => o.cityId === 'karachi').map((o) => o.pm25)).toEqual([30, 31, 32]);
    expect(observations.some((o) => o.pm25 === 999)).toBe(false);
  });

  it('accepts the single-object shape Open-Meteo uses for one location', () => {
    const observations = parseResponse(location([1, 2, 3, 4], [5, 6, 7, 8]), [lahore], now);
    expect(observations).toHaveLength(3);
  });

  it('keeps partial hours but skips hours with no data at all', () => {
    const body = location([null, 15, null, null], [null, null, 40, null]);
    const observations = parseResponse(body, [lahore], now);
    expect(observations.map((o) => [o.pm25, o.pm10])).toEqual([
      [15, null],
      [null, 40],
    ]);
  });

  it('treats negative or non-numeric values as missing', () => {
    const body = location([-1, 'x' as unknown as number, 12, 0], [10, 10, 10, 10]);
    expect(parseResponse(body, [lahore], now).map((o) => o.pm25)).toEqual([null, null, 12]);
  });

  it('throws on API errors and mismatched responses', () => {
    expect(() => parseResponse({ error: true, reason: 'bad latitude' }, [lahore], now)).toThrow(/bad latitude/);
    expect(() => parseResponse([location([1], [1])], [lahore, karachi], now)).toThrow(/1 locations for 2 cities/);
    expect(() => parseResponse([{ latitude: 0, longitude: 0 }], [lahore], now)).toThrow(/no hourly data/);
  });
});

describe('createOpenMeteoSource', () => {
  it('fetches and parses observations', async () => {
    const fetchImpl = vi.fn(async () => Response.json(location([1, 2, 3, 4], [5, 6, 7, 8])));
    const source = createOpenMeteoSource({ fetchImpl, now: () => now });

    const observations = await source.fetchObservations([lahore]);

    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(observations).toHaveLength(3);
  });

  it('surfaces the upstream reason on HTTP errors', async () => {
    const fetchImpl = vi.fn(async () => Response.json({ error: true, reason: 'Too many requests' }, { status: 429 }));
    const source = createOpenMeteoSource({ fetchImpl });

    await expect(source.fetchObservations([lahore])).rejects.toThrow(/429.*Too many requests/);
  });

  it('does not call the network for an empty city list', async () => {
    const fetchImpl = vi.fn();
    const source = createOpenMeteoSource({ fetchImpl });
    await expect(source.fetchObservations([])).resolves.toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
