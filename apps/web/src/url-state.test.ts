import { describe, expect, it } from 'vitest';
import { pickCity, readUrlState, withUrlState } from './url-state';

describe('readUrlState', () => {
  it('reads city and lang', () => {
    expect(readUrlState('?city=karachi&lang=ur')).toEqual({ city: 'karachi', lang: 'ur' });
  });

  it('returns nulls when nothing is set', () => {
    expect(readUrlState('')).toEqual({ city: null, lang: null });
  });

  it('normalises the city id', () => {
    expect(readUrlState('?city=%20Lahore%20').city).toBe('lahore');
  });

  it('treats an empty city as unset', () => {
    expect(readUrlState('?city=').city).toBeNull();
  });

  it('ignores an unknown lang', () => {
    expect(readUrlState('?lang=fr').lang).toBeNull();
  });
});

describe('withUrlState', () => {
  const base = 'https://saans.example/';

  it('writes the city', () => {
    expect(withUrlState(base, { city: 'lahore', lang: 'en' })).toBe('https://saans.example/?city=lahore');
  });

  it('writes lang only for Urdu', () => {
    expect(withUrlState(base, { city: 'lahore', lang: 'ur' })).toBe('https://saans.example/?city=lahore&lang=ur');
    expect(withUrlState(`${base}?city=lahore&lang=ur`, { city: 'lahore', lang: 'en' })).toBe(
      'https://saans.example/?city=lahore',
    );
  });

  it('replaces an existing city', () => {
    expect(withUrlState(`${base}?city=lahore`, { city: 'karachi', lang: 'en' })).toBe(
      'https://saans.example/?city=karachi',
    );
  });

  it('removes the city when none is selected', () => {
    expect(withUrlState(`${base}?city=lahore`, { city: null, lang: 'en' })).toBe('https://saans.example/');
  });

  it('keeps the sub-path, other params and the hash', () => {
    expect(withUrlState('https://u.github.io/saans/?utm=x#map', { city: 'quetta', lang: 'en' })).toBe(
      'https://u.github.io/saans/?utm=x&city=quetta#map',
    );
  });
});

describe('pickCity', () => {
  const readings = [{ city: { id: 'lahore' } }, { city: { id: 'karachi' } }];

  it('keeps a city that has a reading', () => {
    expect(pickCity(readings, 'karachi')).toBe('karachi');
  });

  it('falls back to the worst city for an unknown id', () => {
    expect(pickCity(readings, 'atlantis')).toBe('lahore');
  });

  it('falls back to the worst city when none is wanted', () => {
    expect(pickCity(readings, null)).toBe('lahore');
  });

  it('returns null when there are no readings', () => {
    expect(pickCity([], 'lahore')).toBeNull();
  });
});
