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

/** One ground sensor at one spot. Its readings are never mixed into city readings. */
export interface Station {
  id: string;
  /** The city it is shown under, or null when no tracked city is close. */
  cityId: string | null;
  name: string;
  /** Null when nobody has added an Urdu name yet. Show `name` instead. */
  nameUr: string | null;
  lat: number;
  lon: number;
  instrument: string;
  /** False for low-cost sensors, which are less accurate than regulatory monitors. */
  isReferenceMonitor: boolean;
  /** Who owns and supplies the data, and its licence. Show this next to the reading. */
  attribution: string;
  url: string;
}

/**
 * - `current`: `aqi` is set.
 * - `stale`: the newest hour is too old to describe the air now, so there is no AQI.
 * - `insufficient`: recent data, but too few hours for NowCast, so there is no AQI.
 * - `suspect`: the sensor looks stuck or very different from its neighbours, so there is no AQI.
 */
export type StationStatus = 'current' | 'stale' | 'insufficient' | 'suspect';

export interface StationReading {
  station: Station;
  status: StationStatus;
  aqi: number | null;
  categoryId: AqiCategoryId | null;
  dominantPollutant: Pollutant | null;
  exceedsScale: boolean;
  /** NowCast concentrations in µg/m³. Null unless `status` is `current`. */
  pm25: number | null;
  pm10: number | null;
  /** Start of the most recent hour the station reported (ISO 8601, UTC). */
  observedAt: string;
  sourceId: string;
}

export interface StationsResponse {
  generatedAt: string;
  sources: SourceInfo[];
  readings: StationReading[];
}

export interface StationHistoryResponse {
  station: Station;
  hours: number;
  sourceId: string;
  points: HistoryPoint[];
}
