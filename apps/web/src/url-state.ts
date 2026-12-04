import type { Lang } from './i18n';

/** What a shared link can ask for: `?city=lahore&lang=ur`. */
export interface UrlState {
  city: string | null;
  lang: Lang | null;
}

export function readUrlState(search: string): UrlState {
  const params = new URLSearchParams(search);
  const city = params.get('city')?.trim().toLowerCase() || null;
  const lang = params.get('lang');
  return { city, lang: lang === 'en' || lang === 'ur' ? lang : null };
}

/**
 * Returns `href` with the selected city and language written into it. Other
 * query parameters and the hash are kept. English is the default, so `lang` is
 * only written for Urdu: a link without it opens in the reader's own language.
 */
export function withUrlState(href: string, state: { city: string | null; lang: Lang }): string {
  const url = new URL(href);
  if (state.city) url.searchParams.set('city', state.city);
  else url.searchParams.delete('city');
  if (state.lang === 'ur') url.searchParams.set('lang', 'ur');
  else url.searchParams.delete('lang');
  return url.toString();
}

/** The wanted city if it has a reading, otherwise the first (worst) one. */
export function pickCity(readings: readonly { city: { id: string } }[], wanted: string | null): string | null {
  if (wanted && readings.some((r) => r.city.id === wanted)) return wanted;
  return readings[0]?.city.id ?? null;
}
