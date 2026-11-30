import type { City } from '@saans/core';

export type Lang = 'en' | 'ur';

const STRINGS = {
  en: {
    brand: 'Saans',
    tagline: 'Live air quality across Pakistan',
    switchLang: 'اردو',
    ranking: 'Most polluted right now',
    updated: 'Updated',
    loading: 'Loading air quality…',
    error: 'Could not load air quality data.',
    retry: 'Try again',
    empty: 'No readings yet. The API is still collecting its first data.',
    dominant: 'Main pollutant',
    beyondScale: 'Beyond the AQI scale',
    legend: 'US AQI',
    dataNote: 'Modelled city-wide estimates (~45 km grid), not street-level sensor readings.',
    openSource: 'Open source on GitHub',
    api: 'Public API',
  },
  ur: {
    brand: 'سانس',
    tagline: 'پاکستان بھر میں ہوا کا معیار، لمحہ بہ لمحہ',
    switchLang: 'English',
    ranking: 'اس وقت سب سے زیادہ آلودہ',
    updated: 'اپ ڈیٹ',
    loading: 'ہوا کا معیار لوڈ ہو رہا ہے…',
    error: 'ڈیٹا لوڈ نہیں ہو سکا۔',
    retry: 'دوبارہ کوشش کریں',
    empty: 'ابھی کوئی ریڈنگ نہیں۔ API پہلا ڈیٹا جمع کر رہا ہے۔',
    dominant: 'بنیادی آلودگی',
    beyondScale: 'AQI پیمانے سے باہر',
    legend: 'US AQI',
    dataNote: 'ماڈل شدہ شہری اندازے (~45 کلومیٹر گرڈ)، سڑک کی سطح کے سینسر کی پیمائش نہیں۔',
    openSource: 'GitHub پر اوپن سورس',
    api: 'پبلک API',
  },
} as const;

export type Strings = { [K in keyof (typeof STRINGS)['en']]: string };

export function strings(lang: Lang): Strings {
  return STRINGS[lang];
}

export function cityName(city: City, lang: Lang): string {
  return lang === 'ur' ? city.nameUr : city.name;
}

export function relativeTime(iso: string, lang: Lang, now = Date.now()): string {
  const minutes = Math.round((Date.parse(iso) - now) / 60_000);
  const format = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (Math.abs(minutes) < 60) return format.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 48) return format.format(hours, 'hour');
  return format.format(Math.round(hours / 24), 'day');
}
