import type { City, Station } from '@saans/core';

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
    dataNote: 'City figures are modelled estimates (~45 km grid), not street-level sensor readings.',
    cityKind: 'City-wide estimate (model)',
    stationKind: 'Measured at single spots (sensors)',
    sensorsIn: 'Sensors in {city}',
    showAll: 'Show all {count}',
    showFewer: 'Show fewer',
    observed: 'Observed',
    stationNote: 'Each shows the air at one location, not the whole city, and can differ a lot from the city-wide estimate.',
    stationNoteLowCost:
      'Each is a low-cost sensor at one location, not the whole city. They are less accurate than official monitors and can differ a lot from the city-wide estimate.',
    shortStale: 'No recent data',
    shortInsufficient: 'Not enough data yet',
    shortSuspect: 'Readings look wrong',
    stationStale: 'No recent reading, so no AQI is shown. The sensor may be offline.',
    stationInsufficient: 'Not enough recent hours to work out an AQI.',
    stationSuspect:
      'The sensor is stuck on one value or very different from the sensors around it, so no AQI is shown.',
    dataFrom: 'Data:',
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
    dataNote: 'شہروں کے اعداد ماڈل شدہ اندازے ہیں (~45 کلومیٹر گرڈ)، سڑک کی سطح کے سینسر کی پیمائش نہیں۔',
    cityKind: 'پورے شہر کا اندازہ (ماڈل)',
    stationKind: 'الگ الگ مقامات کی پیمائش (سینسر)',
    sensorsIn: '{city} کے سینسر',
    showAll: 'تمام {count} دکھائیں',
    showFewer: 'کم دکھائیں',
    observed: 'پیمائش کا وقت:',
    stationNote: 'ہر سینسر صرف اپنے مقام کی ہوا بتاتا ہے، پورے شہر کی نہیں، اور پورے شہر کے اندازے سے کافی مختلف ہو سکتا ہے۔',
    stationNoteLowCost:
      'ہر ایک کم قیمت سینسر ہے جو صرف اپنے مقام کی ہوا بتاتا ہے، پورے شہر کی نہیں۔ یہ سرکاری مانیٹر جتنے درست نہیں اور پورے شہر کے اندازے سے کافی مختلف ہو سکتے ہیں۔',
    shortStale: 'تازہ ڈیٹا نہیں',
    shortInsufficient: 'ابھی ڈیٹا ناکافی ہے',
    shortSuspect: 'ریڈنگ غلط لگتی ہے',
    stationStale: 'کوئی تازہ ریڈنگ نہیں، اس لیے AQI نہیں دکھایا جا رہا۔ ممکن ہے سینسر بند ہو۔',
    stationInsufficient: 'AQI نکالنے کے لیے حالیہ گھنٹوں کا ڈیٹا کافی نہیں۔',
    stationSuspect: 'سینسر ایک ہی عدد پر رکا ہوا ہے یا آس پاس کے سینسروں سے بہت مختلف ہے، اس لیے AQI نہیں دکھایا جا رہا۔',
    dataFrom: 'ڈیٹا:',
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

export function stationName(station: Station, lang: Lang): string {
  return (lang === 'ur' && station.nameUr) || station.name;
}

/** The hour a station measured, in Pakistan time, e.g. "29 Dec, 17:00–18:00 PKT". `iso` is the start of the hour. */
export function observedHour(iso: string, lang: Lang): string {
  const start = new Date(iso);
  const end = new Date(start.getTime() + 3_600_000);
  const locale = lang === 'ur' ? 'ur-PK' : 'en-GB';
  const timeZone = 'Asia/Karachi';
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone });
  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone });
  // The isolates keep the times in order inside right-to-left text.
  const comma = lang === 'ur' ? '،' : ',';
  return `${day.format(start)}${comma} \u2066${time.format(start)}–${time.format(end)} PKT\u2069`;
}

export function relativeTime(iso: string, lang: Lang, now = Date.now()): string {
  const minutes = Math.round((Date.parse(iso) - now) / 60_000);
  const format = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (Math.abs(minutes) < 60) return format.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 48) return format.format(hours, 'hour');
  return format.format(Math.round(hours / 24), 'day');
}
