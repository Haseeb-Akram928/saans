import { describe, expect, it, vi } from 'vitest';
import { TEST_CITIES, TEST_STATIONS } from '../test-helpers.js';
import {
  OPENAQ_INFO,
  STATION_MAX_SILENCE_DAYS,
  buildUrl,
  createOpenAqSource,
  parseHours,
  parseLatest,
  parseLocation,
  type OpenAqOptions,
} from './openaq.js';

const campus = TEST_STATIONS[0]!;
const rooftop = TEST_STATIONS[1]!;

const now = new Date('2026-11-30T05:30:00Z');
const from = new Date('2026-11-28T05:30:00Z');

/** One item of OpenAQ's /v3/sensors/{id}/hours response, trimmed to what matters. */
function hour(start: string, value: unknown, name = 'pm25', units = 'µg/m³') {
  return {
    value,
    flagInfo: { hasFlags: false },
    parameter: { id: 2, name, units, displayName: name },
    period: {
      label: '1 hour',
      interval: '01:00:00',
      datetimeFrom: { utc: start, local: start },
      datetimeTo: { utc: new Date(Date.parse(start) + 3_600_000).toISOString(), local: start },
    },
  };
}

/** One item of OpenAQ's /v3/locations response, trimmed to what matters. */
function location(overrides: Record<string, unknown> = {}) {
  return {
    id: 77,
    name: ' WWF  Office ',
    isMobile: false,
    isMonitor: false,
    owner: { id: 1, name: 'WWF' },
    provider: { id: 440, name: 'Hawanama' },
    coordinates: { latitude: 31.52, longitude: 74.33 },
    instruments: [{ id: 17, name: 'AirVisual' }],
    sensors: [
      { id: 700, parameter: { name: 'temperature', units: 'c' } },
      { id: 701, parameter: { name: 'pm25', units: 'µg/m³' } },
    ],
    licenses: [{ id: 41, name: 'CC BY 4.0', attribution: { name: 'WWF', url: null }, dateTo: null }],
    datetimeLast: { utc: '2026-11-30T05:00:00Z' },
    ...overrides,
  };
}
const parseOne = (overrides?: Record<string, unknown>) => parseLocation(location(overrides), TEST_CITIES, now);

/** A source that never waits or touches the network. */
const createSource = (options: Partial<OpenAqOptions>) =>
  createOpenAqSource({ apiKey: 'test-key', now: () => now, sleep: async () => {}, ...options });

const parse = (results: unknown[]) => [...parseHours({ results }, 'pm25', from, now)];

describe('buildUrl', () => {
  it('asks for one sensor and a UTC time range', () => {
    const url = new URL(buildUrl(11, from, now));
    expect(url.origin + url.pathname).toBe('https://api.openaq.org/v3/sensors/11/hours');
    expect(url.searchParams.get('datetime_from')).toBe('2026-11-28T05:30:00.000Z');
    expect(url.searchParams.get('datetime_to')).toBe('2026-11-30T05:30:00.000Z');
    expect(url.searchParams.get('limit')).toBe('1000');
  });
});

describe('parseHours', () => {
  it('keys each value by the start of its hour', () => {
    expect(parse([hour('2026-11-30T03:00:00Z', 215), hour('2026-11-30T04:00:00Z', 228.5)])).toEqual([
      ['2026-11-30T03:00:00.000Z', 215],
      ['2026-11-30T04:00:00.000Z', 228.5],
    ]);
  });

  it('drops the hour that is still in progress', () => {
    expect(parse([hour('2026-11-30T04:00:00Z', 1), hour('2026-11-30T05:00:00Z', 2)])).toEqual([
      ['2026-11-30T04:00:00.000Z', 1],
    ]);
  });

  it('skips missing, negative, non-numeric and impossible values, and hours without a time', () => {
    const noPeriod = { ...hour('2026-11-30T00:00:00Z', 5), period: null };
    expect(
      parse([
        hour('2026-11-30T00:00:00Z', null),
        hour('2026-11-30T01:00:00Z', -999),
        hour('2026-11-30T02:00:00Z', '12'),
        noPeriod,
        hour('2026-11-30T03:00:00Z', 0),
        hour('2026-11-29T01:00:00Z', 9999),
        hour('2026-11-29T02:00:00Z', 1400),
      ]),
    ).toEqual([
      ['2026-11-30T03:00:00.000Z', 0],
      ['2026-11-29T02:00:00.000Z', 1400],
    ]);
  });

  it('accepts either Unicode micro sign', () => {
    expect(parse([hour('2026-11-30T03:00:00Z', 1, 'pm25', '\u00b5g/m³')])).toHaveLength(1);
    expect(parse([hour('2026-11-30T03:00:00Z', 1, 'pm25', '\u03bcg/m³')])).toHaveLength(1);
  });

  it('rejects another pollutant or unit instead of storing it', () => {
    expect(() => parse([hour('2026-11-30T03:00:00Z', 1, 'pm1')])).toThrow(/pm1 .*expected pm25/);
    expect(() => parse([hour('2026-11-30T03:00:00Z', 1, 'pm25', 'ppm')])).toThrow(/in ppm/);
  });

  it('throws when every hour is older than the requested period', () => {
    expect(() => parse([hour('2025-11-18T05:00:00Z', 1), hour('2025-11-18T06:00:00Z', 1)])).toThrow(
      /before the requested period/,
    );
  });

  it('treats an empty result as a quiet sensor, and an unexpected body as an error', () => {
    expect(parse([])).toEqual([]);
    expect(() => parseHours(null, 'pm25', from, now)).toThrow(/no results/);
    expect(() => parseHours({ message: 'hi' }, 'pm25', from, now)).toThrow(/no results/);
  });
});

describe('parseLatest', () => {
  const latest = (utc: string, value: unknown, sensorsId = 11) => ({ results: [{ datetime: { utc }, value, sensorsId }] });

  it('stores the value under the hour that ended at its timestamp', () => {
    expect([...parseLatest(latest('2026-11-30T05:00:00Z', 68), 11, now)]).toEqual([['2026-11-30T04:00:00.000Z', 68]]);
  });

  it('ignores other sensors, values not stamped on the hour, the future and invalid values', () => {
    expect(parseLatest(latest('2026-11-30T05:00:00Z', 68, 12), 11, now).size).toBe(0);
    expect(parseLatest(latest('2026-11-30T05:12:00Z', 68), 11, now).size).toBe(0);
    expect(parseLatest(latest('2026-11-30T06:00:00Z', 68), 11, now).size).toBe(0);
    expect(parseLatest(latest('2026-11-30T05:00:00Z', -1), 11, now).size).toBe(0);
    expect(() => parseLatest({}, 11, now)).toThrow(/no results/);
  });
});

describe('parseLocation', () => {
  it('turns a location into a station under its nearest city', () => {
    expect(parseOne()).toEqual({
      id: 'openaq-77',
      cityId: 'lahore',
      name: 'WWF Office',
      nameUr: null,
      lat: 31.52,
      lon: 74.33,
      instrument: 'AirVisual',
      isReferenceMonitor: false,
      attribution: 'WWF, via Hawanama and OpenAQ (CC BY 4.0)',
      url: 'https://explore.openaq.org/locations/77',
      lastReportedAt: '2026-11-30T05:00:00.000Z',
      locationId: 77,
      sensors: { pm25: 701 },
      reportsHourlyMeans: true,
    });
  });

  it('keeps stations far from every tracked city, without a city', () => {
    expect(parseOne({ coordinates: { latitude: 25.12, longitude: 62.32 } })?.cityId).toBeNull();
  });

  it('uses the Urdu name when someone has added one', () => {
    expect(parseOne({ id: 6135351 })?.nameUr).toMatch(/جی سی یو/);
  });

  it('does not credit placeholder owners', () => {
    for (const name of ['Unknown Person', 'OpenAQ admin']) {
      const licenses = [{ name: 'CC BY 4.0', attribution: { name }, dateTo: null }];
      expect(parseOne({ licenses })?.attribution).toBe('Hawanama, via OpenAQ (CC BY 4.0)');
    }
  });

  it('skips stations we may not redistribute', () => {
    expect(parseOne({ licenses: null })).toBeNull();
    expect(parseOne({ licenses: [{ name: 'CC BY-NC 4.0' }] })).toBeNull();
    expect(parseOne({ licenses: [{ name: 'CC BY 4.0', dateTo: '2026-01-01' }] })).toBeNull();
  });

  it('skips silent and mobile stations, and ones without a position or a particulate sensor', () => {
    const daysAgo = (days: number) => ({ utc: new Date(now.getTime() - days * 86_400_000).toISOString() });
    expect(parseOne({ datetimeLast: daysAgo(STATION_MAX_SILENCE_DAYS - 0.1) })).not.toBeNull();
    expect(parseOne({ datetimeLast: daysAgo(STATION_MAX_SILENCE_DAYS + 0.1) })).toBeNull();
    expect(parseOne({ datetimeLast: null })).toBeNull();
    expect(parseOne({ isMobile: true })).toBeNull();
    expect(parseOne({ coordinates: null })).toBeNull();
    expect(parseOne({ sensors: [{ id: 1, parameter: { name: 'pm25', units: 'ppm' } }] })).toBeNull();
  });
});

describe('createOpenAqSource', () => {
  it('lists stations in Pakistan', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => Response.json({ results: [location(), location({ licenses: [] })] }));

    const stations = await createSource({ fetchImpl }).fetchStations(TEST_CITIES);

    expect(stations.map((s) => s.id)).toEqual(['openaq-77']);
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(new URL(String(fetchImpl.mock.calls[0]![0])).searchParams.get('iso')).toBe('PK');
  });

  it('reads every page of a long station list', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async (url) => {
      const page = Number(new URL(String(url)).searchParams.get('page'));
      return Response.json({ results: Array.from({ length: page === 1 ? 1000 : 3 }, (_, i) => location({ id: page * 10_000 + i })) });
    });
    expect(await createSource({ fetchImpl }).fetchStations(TEST_CITIES)).toHaveLength(1003);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('sends the key as a header, never in the URL', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => Response.json({ results: [hour('2026-11-30T04:00:00Z', 7)] }));

    const observations = await createSource({ fetchImpl }).fetchObservations([campus]);

    expect(observations).toEqual([
      { stationId: 'campus', sourceId: OPENAQ_INFO.id, time: '2026-11-30T04:00:00.000Z', pm25: 7, pm10: null },
    ]);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(new Headers(init?.headers).get('x-api-key')).toBe('test-key');
    expect(String(url)).not.toContain('test-key');
  });

  it('merges PM2.5 and PM10 sensors by hour, keeping partial hours', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async (url) =>
      Response.json({
        results: String(url).includes('/sensors/21/')
          ? [hour('2026-11-30T02:00:00Z', 20), hour('2026-11-30T03:00:00Z', 30)]
          : [hour('2026-11-30T03:00:00Z', 60, 'pm10'), hour('2026-11-30T04:00:00Z', 80, 'pm10')],
      }),
    );
    const observations = await createSource({ fetchImpl }).fetchObservations([rooftop]);

    expect(observations.map((o) => [o.time, o.pm25, o.pm10])).toEqual([
      ['2026-11-30T02:00:00.000Z', 20, null],
      ['2026-11-30T03:00:00.000Z', 30, 60],
      ['2026-11-30T04:00:00.000Z', null, 80],
    ]);
  });

  it('spaces requests out to stay under 60 a minute', async () => {
    let clock = now.getTime();
    const startedAt: number[] = [];
    const source = createSource({
      now: () => new Date(clock),
      sleep: async (ms) => void (clock += ms),
      fetchImpl: async () => {
        startedAt.push(clock);
        clock += 200; // time the request takes
        return Response.json({ results: [] });
      },
    });

    await source.fetchObservations([campus, campus, campus]);

    expect(startedAt.map((t) => t - startedAt[0]!)).toEqual([0, 1100, 2200]);
  });

  it('waits for the rate limit to reset and retries once', async () => {
    const limited = () => Response.json({ message: 'Too many' }, { status: 429, headers: { 'x-ratelimit-reset': '12' } });
    const sleep = vi.fn(async () => {});
    const fetchImpl = vi.fn<typeof fetch>(async () => Response.json({ results: [hour('2026-11-30T04:00:00Z', 7)] }));
    fetchImpl.mockImplementationOnce(async () => limited());

    expect(await createSource({ fetchImpl, sleep }).fetchObservations([campus])).toHaveLength(1);
    expect(sleep).toHaveBeenCalledWith(12_000);

    const always = createSource({ fetchImpl: async () => limited(), sleep });
    await expect(always.fetchObservations([campus])).rejects.toThrow(/429/);
  });

  describe('when the hourly endpoint keeps failing', () => {
    const fetchImpl: typeof fetch = async (url) =>
      String(url).endsWith('/locations/1/latest')
        ? Response.json({ results: [{ datetime: { utc: '2026-11-30T05:00:00Z' }, value: 68, sensorsId: 11 }] })
        : new Response('Internal Server Error', { status: 500, statusText: 'Internal Server Error' });

    it('falls back to the latest value for stations that report hourly means', async () => {
      const observations = await createSource({ fetchImpl }).fetchObservations([{ ...campus, reportsHourlyMeans: true }]);
      expect(observations.map((o) => [o.time, o.pm25])).toEqual([['2026-11-30T04:00:00.000Z', 68]]);
    });

    it('fails for other stations, whose latest value is not an hourly mean', async () => {
      await expect(createSource({ fetchImpl }).fetchObservations([campus])).rejects.toThrow(
        /sensor 11 failed \(500\): Internal Server Error/,
      );
    });
  });

  it('surfaces the upstream reason, without a fallback, when the key is rejected', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => Response.json({ message: 'Unauthorized.' }, { status: 401 }));
    const source = createSource({ fetchImpl });
    await expect(source.fetchObservations([{ ...campus, reportsHourlyMeans: true }])).rejects.toThrow(
      /sensor 11 failed \(401\): Unauthorized/,
    );
    await expect(source.fetchStations(TEST_CITIES)).rejects.toThrow(/stations failed \(401\)/);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
