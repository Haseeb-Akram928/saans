import { describe, expect, it } from 'vitest';
import { concentrationToAqi, overallAqi, truncate } from './aqi.js';

describe('truncate', () => {
  it('drops digits instead of rounding', () => {
    expect(truncate(35.49, 1)).toBe(35.4);
    expect(truncate(54.9, 0)).toBe(54);
  });

  it('is not tripped up by floating point representation', () => {
    expect(truncate(35.4, 1)).toBe(35.4);
    expect(truncate(0.3, 1)).toBe(0.3);
  });
});

describe('concentrationToAqi – PM2.5 (2024 breakpoints)', () => {
  it.each([
    [0, 0],
    [9.0, 50],
    [9.05, 50], // truncated to 9.0
    [9.1, 51],
    [12.0, 56],
    [35.4, 100],
    [35.49, 100],
    [35.5, 101],
    [55.5, 151],
    [125.4, 200],
    [125.5, 201],
    [225.5, 301],
    [250, 350],
    [325.4, 500],
  ])('%d µg/m³ → AQI %d', (concentration, expected) => {
    expect(concentrationToAqi('pm25', concentration)).toEqual({ aqi: expected, exceedsScale: false });
  });

  it('caps at 500 and flags concentrations above the scale', () => {
    expect(concentrationToAqi('pm25', 325.5)).toEqual({ aqi: 500, exceedsScale: true });
    expect(concentrationToAqi('pm25', 900)).toEqual({ aqi: 500, exceedsScale: true });
  });
});

describe('concentrationToAqi – PM10', () => {
  it.each([
    [0, 0],
    [54, 50],
    [54.9, 50], // truncated to 54
    [55, 51],
    [154, 100],
    [200, 123],
    [425, 301],
    [604, 500],
  ])('%d µg/m³ → AQI %d', (concentration, expected) => {
    expect(concentrationToAqi('pm10', concentration).aqi).toBe(expected);
  });

  it('flags values above the scale', () => {
    expect(concentrationToAqi('pm10', 605)).toEqual({ aqi: 500, exceedsScale: true });
  });
});

describe('concentrationToAqi – invalid input', () => {
  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('rejects %d', (value) => {
    expect(() => concentrationToAqi('pm25', value)).toThrow(RangeError);
  });
});

describe('overallAqi', () => {
  it('uses the worst pollutant', () => {
    expect(overallAqi({ pm25: 12, pm10: 200 })).toEqual({
      aqi: 123,
      exceedsScale: false,
      dominantPollutant: 'pm10',
    });
  });

  it('skips missing pollutants', () => {
    expect(overallAqi({ pm25: null, pm10: 30 })).toEqual({
      aqi: 28,
      exceedsScale: false,
      dominantPollutant: 'pm10',
    });
  });

  it('returns null when nothing is usable', () => {
    expect(overallAqi({})).toBeNull();
    expect(overallAqi({ pm25: null, pm10: Number.NaN })).toBeNull();
  });
});
