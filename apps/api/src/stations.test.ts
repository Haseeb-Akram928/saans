import { describe, expect, it } from 'vitest';
import { CITIES } from './cities.js';
import { STATION_NAMES_UR, distanceKm, nearestCityId, toPublicStation } from './stations.js';
import { TEST_STATIONS } from './test-helpers.js';

const at = (id: string) => CITIES.find((c) => c.id === id)!;

describe('distanceKm', () => {
  it('matches known distances', () => {
    expect(distanceKm(at('lahore'), at('lahore'))).toBe(0);
    // One degree of latitude is about 111.2 km everywhere.
    expect(distanceKm({ lat: 30, lon: 70 }, { lat: 31, lon: 70 })).toBeCloseTo(111.2, 1);
    // A degree of longitude shrinks with the cosine of the latitude.
    expect(distanceKm({ lat: 60, lon: 70 }, { lat: 60, lon: 71 })).toBeCloseTo(55.6, 1);
  });
});

describe('nearestCityId', () => {
  it('picks the closer of two cities that are both in range', () => {
    expect(nearestCityId({ lat: 33.72, lon: 73.06 }, CITIES)).toBe('islamabad');
    expect(nearestCityId({ lat: 33.55, lon: 73.02 }, CITIES)).toBe('rawalpindi');
  });

  it('returns null when every city is too far', () => {
    // Kasur, about 50 km from Lahore.
    expect(nearestCityId({ lat: 31.1156, lon: 74.4467 }, CITIES)).toBeNull();
  });
});

describe('toPublicStation', () => {
  it('drops what only ingestion needs', () => {
    expect(Object.keys(toPublicStation(TEST_STATIONS[0]!)).sort()).toEqual([
      'attribution',
      'cityId',
      'id',
      'instrument',
      'isReferenceMonitor',
      'lat',
      'lon',
      'name',
      'nameUr',
      'url',
    ]);
  });
});

describe('STATION_NAMES_UR', () => {
  it('uses station ids as keys', () => {
    for (const id of Object.keys(STATION_NAMES_UR)) expect(id).toMatch(/^openaq-\d+$/);
  });
});
