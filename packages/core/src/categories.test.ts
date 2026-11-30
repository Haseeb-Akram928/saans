import { describe, expect, it } from 'vitest';
import { AQI_CATEGORIES, categoryById, categoryFor } from './categories.js';

describe('categoryFor', () => {
  it.each([
    [0, 'good'],
    [50, 'good'],
    [51, 'moderate'],
    [100, 'moderate'],
    [101, 'usg'],
    [150, 'usg'],
    [151, 'unhealthy'],
    [200, 'unhealthy'],
    [201, 'very-unhealthy'],
    [300, 'very-unhealthy'],
    [301, 'hazardous'],
    [500, 'hazardous'],
  ])('AQI %d is %s', (aqi, id) => {
    expect(categoryFor(aqi).id).toBe(id);
  });

  it('rejects invalid values', () => {
    expect(() => categoryFor(-5)).toThrow(RangeError);
  });
});

describe('AQI_CATEGORIES', () => {
  it('covers 0–500 without gaps or overlaps', () => {
    expect(AQI_CATEGORIES[0]!.min).toBe(0);
    expect(AQI_CATEGORIES.at(-1)!.max).toBe(500);
    for (let i = 1; i < AQI_CATEGORIES.length; i++) {
      expect(AQI_CATEGORIES[i]!.min).toBe(AQI_CATEGORIES[i - 1]!.max + 1);
    }
  });

  it('has English and Urdu text for every band', () => {
    for (const category of AQI_CATEGORIES) {
      expect(category.label.en).not.toBe('');
      expect(category.label.ur).not.toBe('');
      expect(category.advice.en).not.toBe('');
      expect(category.advice.ur).not.toBe('');
    }
  });

  it('can be looked up by id', () => {
    expect(categoryById('hazardous').color).toBe('#7e0023');
  });
});
