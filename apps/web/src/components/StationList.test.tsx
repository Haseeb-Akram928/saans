import type { City, StationReading, StationStatus } from '@saans/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { observedHour, strings, type Lang } from '../i18n';
import { StationList, StationRow, stationsInCity } from './StationList';

const lahore: City = { id: 'lahore', name: 'Lahore', nameUr: 'لاہور', province: 'Punjab', lat: 31.55, lon: 74.34 };

const current: StationReading = {
  station: {
    id: 'openaq-1',
    cityId: 'lahore',
    name: 'Campus sensor',
    nameUr: 'کیمپس سینسر',
    lat: 31.57,
    lon: 74.31,
    instrument: 'Test instrument',
    isReferenceMonitor: false,
    attribution: 'Test owner (CC BY 4.0)',
    url: 'https://example.com/campus',
  },
  status: 'current',
  aqi: 350,
  categoryId: 'hazardous',
  dominantPollutant: 'pm25',
  exceedsScale: false,
  pm25: 250.4,
  pm10: null,
  observedAt: '2026-11-30T12:00:00.000Z',
  sourceId: 'openaq',
};

const withoutAqi = (status: StationStatus): StationReading => ({
  ...current,
  status,
  aqi: null,
  categoryId: null,
  dominantPollutant: null,
  pm25: null,
});

const named = (name: string, reading: StationReading, cityId: string | null = 'lahore'): StationReading => ({
  ...reading,
  station: { ...reading.station, id: name, name, cityId },
});

const row = (reading: StationReading, lang: Lang = 'en') =>
  renderToStaticMarkup(<StationRow reading={reading} lang={lang} t={strings(lang)} />);
const list = (readings: StationReading[], lang: Lang = 'en') =>
  renderToStaticMarkup(<StationList city={lahore} readings={readings} lang={lang} t={strings(lang)} />);

describe('stationsInCity', () => {
  it('keeps the city’s stations, worst first, then the ones without an AQI by name', () => {
    const readings = [
      named('B silent', withoutAqi('stale')),
      named('low', { ...current, aqi: 90 }),
      named('elsewhere', current, 'karachi'),
      named('no city', current, null),
      named('A new', withoutAqi('insufficient')),
      named('high', { ...current, aqi: 400 }),
    ];
    expect(stationsInCity(readings, 'lahore').map((r) => r.station.name)).toEqual(['high', 'low', 'A new', 'B silent']);
  });
});

describe('StationRow', () => {
  it('shows the AQI with its hour and a link to the source', () => {
    const html = row(current);
    expect(html).toContain('AQI 350');
    expect(html).toContain('PM2.5 250 µg/m³');
    expect(html).toContain('dateTime="2026-11-30T12:00:00.000Z"');
    expect(html).toContain('href="https://example.com/campus"');
    expect(html).toContain('Test owner (CC BY 4.0)');
  });

  it('shows no AQI, but the reason and the time, for stations that can’t have one', () => {
    const t = strings('en');
    for (const [status, reason] of [
      ['stale', t.stationStale],
      ['insufficient', t.stationInsufficient],
      ['suspect', t.stationSuspect],
    ] as const) {
      const html = row(withoutAqi(status));
      expect(html).not.toContain('city-aqi');
      expect(html).toContain(reason);
      expect(html).toContain('dateTime="2026-11-30T12:00:00.000Z"');
    }
  });

  it('caps the AQI label', () => {
    expect(row({ ...current, aqi: 500, exceedsScale: true })).toContain('500+');
  });

  it('uses the Urdu name, or the original when there is none', () => {
    expect(row(current, 'ur')).toContain('کیمپس سینسر');
    expect(row({ ...current, station: { ...current.station, nameUr: null } }, 'ur')).toContain('Campus sensor');
  });
});

describe('StationList', () => {
  const many = Array.from({ length: 8 }, (_, i) => named(`Station ${i}`, current));
  const rows = (html: string) => html.split('<details').length - 1;

  it('shows the first five and offers the rest', () => {
    const html = list(many);
    expect(rows(html)).toBe(5);
    expect(html).toContain('Show all 8');
    expect(html).toContain('Sensors in Lahore');
  });

  it('has no button when everything fits', () => {
    expect(rows(list(many.slice(0, 5)))).toBe(5);
    expect(list(many.slice(0, 5))).not.toContain('<button');
  });

  it('renders nothing for a city without stations', () => {
    expect(list([])).toBe('');
  });

  it('calls sensors low-cost unless they are all reference monitors', () => {
    const { stationNote, stationNoteLowCost } = strings('en');
    expect(list([current])).toContain(stationNoteLowCost);
    const reference = { ...current, station: { ...current.station, isReferenceMonitor: true } };
    expect(list([reference])).toContain(stationNote);
    expect(list([reference])).not.toContain(stationNoteLowCost);
  });

  it('renders in Urdu', () => {
    const html = list(many, 'ur');
    expect(html).toContain('لاہور');
    expect(html).toContain(strings('ur').stationNoteLowCost);
    expect(html).not.toMatch(/\{city\}|\{count\}/);
  });
});

describe('observedHour', () => {
  const plain = (s: string) => s.replace(/[\u2066\u2069]/g, '');

  it('shows the measured hour in Pakistan time, whatever the reader’s time zone', () => {
    expect(plain(observedHour('2026-11-30T12:00:00.000Z', 'en'))).toBe('30 Nov, 17:00–18:00 PKT');
  });

  it('uses the Pakistani date for hours after midnight there', () => {
    expect(plain(observedHour('2026-11-30T19:00:00.000Z', 'en'))).toBe('1 Dec, 00:00–01:00 PKT');
  });

  it('keeps the times in order in Urdu', () => {
    expect(observedHour('2026-11-30T12:00:00.000Z', 'ur')).toMatch(/، \u206617:00–18:00 PKT\u2069$/);
  });
});
