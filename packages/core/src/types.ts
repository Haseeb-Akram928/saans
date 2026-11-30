import type { Pollutant } from './aqi.js';
import type { AqiCategoryId } from './categories.js';

/** Shapes returned by the public Saans API. */

export interface City {
  id: string;
  name: string;
  nameUr: string;
  province: string;
  lat: number;
  lon: number;
}

export interface SourceInfo {
  id: string;
  name: string;
  attribution: string;
  url: string;
  /** What the numbers do and do not represent (e.g. modelled vs measured, resolution). */
  note: string;
}

export interface CityReading {
  city: City;
  aqi: number;
  categoryId: AqiCategoryId;
  dominantPollutant: Pollutant;
  exceedsScale: boolean;
  /** NowCast concentrations in µg/m³. */
  pm25: number | null;
  pm10: number | null;
  /** The most recent hour that went into this reading (ISO 8601, UTC). */
  observedAt: string;
  sourceId: string;
}

export interface LatestResponse {
  generatedAt: string;
  sources: SourceInfo[];
  readings: CityReading[];
}

export interface HistoryPoint {
  time: string;
  pm25: number | null;
  pm10: number | null;
  /** AQI of this single hour (not NowCast). */
  aqi: number | null;
}

export interface HistoryResponse {
  city: City;
  hours: number;
  sourceId: string;
  points: HistoryPoint[];
}
