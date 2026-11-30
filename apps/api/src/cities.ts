import type { City } from '@saans/core';

/**
 * Cities tracked by Saans. Coordinates are approximate city centres.
 * Adding a city is a great first contribution: append it here and open a PR.
 */
export const CITIES: readonly City[] = [
  { id: 'lahore', name: 'Lahore', nameUr: 'لاہور', province: 'Punjab', lat: 31.5497, lon: 74.3436 },
  { id: 'karachi', name: 'Karachi', nameUr: 'کراچی', province: 'Sindh', lat: 24.8607, lon: 67.0011 },
  { id: 'islamabad', name: 'Islamabad', nameUr: 'اسلام آباد', province: 'Islamabad Capital Territory', lat: 33.6844, lon: 73.0479 },
  { id: 'rawalpindi', name: 'Rawalpindi', nameUr: 'راولپنڈی', province: 'Punjab', lat: 33.5651, lon: 73.0169 },
  { id: 'faisalabad', name: 'Faisalabad', nameUr: 'فیصل آباد', province: 'Punjab', lat: 31.4504, lon: 73.135 },
  { id: 'multan', name: 'Multan', nameUr: 'ملتان', province: 'Punjab', lat: 30.1575, lon: 71.5249 },
  { id: 'gujranwala', name: 'Gujranwala', nameUr: 'گوجرانوالہ', province: 'Punjab', lat: 32.1877, lon: 74.1945 },
  { id: 'sialkot', name: 'Sialkot', nameUr: 'سیالکوٹ', province: 'Punjab', lat: 32.4945, lon: 74.5229 },
  { id: 'sargodha', name: 'Sargodha', nameUr: 'سرگودھا', province: 'Punjab', lat: 32.0836, lon: 72.6711 },
  { id: 'bahawalpur', name: 'Bahawalpur', nameUr: 'بہاولپور', province: 'Punjab', lat: 29.3956, lon: 71.6836 },
  { id: 'peshawar', name: 'Peshawar', nameUr: 'پشاور', province: 'Khyber Pakhtunkhwa', lat: 34.0151, lon: 71.5249 },
  { id: 'abbottabad', name: 'Abbottabad', nameUr: 'ایبٹ آباد', province: 'Khyber Pakhtunkhwa', lat: 34.1688, lon: 73.2215 },
  { id: 'quetta', name: 'Quetta', nameUr: 'کوئٹہ', province: 'Balochistan', lat: 30.1798, lon: 66.975 },
  { id: 'hyderabad', name: 'Hyderabad', nameUr: 'حیدرآباد', province: 'Sindh', lat: 25.396, lon: 68.3578 },
  { id: 'sukkur', name: 'Sukkur', nameUr: 'سکھر', province: 'Sindh', lat: 27.7052, lon: 68.8574 },
  { id: 'gilgit', name: 'Gilgit', nameUr: 'گلگت', province: 'Gilgit-Baltistan', lat: 35.9208, lon: 74.3089 },
];

export function findCity(cities: readonly City[], id: string): City | undefined {
  return cities.find((c) => c.id === id);
}
