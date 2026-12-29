import type { City, SourceInfo } from '@saans/core';
import type { TrackedStation } from '../stations.js';

/** One hour of concentrations from one upstream source. */
export interface HourlyValues {
  sourceId: string;
  /** Start of the hour, ISO 8601 in UTC (e.g. 2026-11-30T05:00:00.000Z). */
  time: string;
  pm25: number | null;
  pm10: number | null;
}

/** One hour of data for one city. */
export interface Observation extends HourlyValues {
  cityId: string;
}

/** One hour of data from one ground station. */
export interface StationObservation extends HourlyValues {
  stationId: string;
}

/**
 * Every upstream provider (Open-Meteo, OpenAQ, EPD Punjab, PurpleAir…) implements this.
 * Sources only fetch and normalise; storage and AQI maths live elsewhere.
 *
 * City-wide sources use the defaults. Ground sensors use `StationSource`, so a
 * measurement at one spot can't be stored as a city's value.
 */
export interface AirQualitySource<Place = City, Row extends HourlyValues = Observation> {
  info: SourceInfo;
  fetchObservations(places: readonly Place[]): Promise<Row[]>;
}

export interface StationSource extends AirQualitySource<TrackedStation, StationObservation> {
  /** Stations that reported recently and may be redistributed, each matched to its nearest city. */
  fetchStations(cities: readonly City[]): Promise<TrackedStation[]>;
}
