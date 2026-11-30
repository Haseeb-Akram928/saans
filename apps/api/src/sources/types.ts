import type { City, SourceInfo } from '@saans/core';

/** One hour of data for one city from one upstream source. */
export interface Observation {
  cityId: string;
  sourceId: string;
  /** Start of the hour, ISO 8601 in UTC (e.g. 2026-11-30T05:00:00.000Z). */
  time: string;
  pm25: number | null;
  pm10: number | null;
}

/**
 * Every upstream provider (Open-Meteo, OpenAQ, EPD Punjab, PurpleAir…) implements this.
 * Sources only fetch and normalise; storage and AQI maths live elsewhere.
 */
export interface AirQualitySource {
  info: SourceInfo;
  fetchObservations(cities: readonly City[]): Promise<Observation[]>;
}
