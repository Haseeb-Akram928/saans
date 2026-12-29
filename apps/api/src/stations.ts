import type { City, Station } from '@saans/core';

/** A station found upstream, plus what's needed to fetch it. The API returns only `Station`. */
export interface TrackedStation extends Station {
  /** When the station last reported anything, ISO 8601 UTC. */
  lastReportedAt: string;
  /** Upstream location id. */
  locationId: number;
  /** Upstream sensor id per pollutant. */
  sensors: { pm25?: number; pm10?: number };
  /** True when each report is already an hourly mean, stamped with the end of its hour. */
  reportsHourlyMeans: boolean;
}

/** A station further than this from every tracked city isn't shown under one. */
export const CITY_RADIUS_KM = 25;

/**
 * Urdu names for stations, by station id. Upstream only has the English ones,
 * and the app shows those when a station isn't listed here. Additions are welcome.
 */
export const STATION_NAMES_UR: Readonly<Record<string, string>> = {
  'openaq-6135351': 'ہائیکنگ اینڈ ماؤنٹینیئرنگ کلب جی سی یو لاہور',
};

interface Point {
  lat: number;
  lon: number;
}

const EARTH_RADIUS_KM = 6371;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Great-circle (haversine) distance. */
export function distanceKm(a: Point, b: Point): number {
  const h =
    Math.sin(toRadians(b.lat - a.lat) / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(toRadians(b.lon - a.lon) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** The closest tracked city within `CITY_RADIUS_KM`, or null. */
export function nearestCityId(point: Point, cities: readonly City[]): string | null {
  let nearest: string | null = null;
  let nearestKm = CITY_RADIUS_KM;
  for (const city of cities) {
    const km = distanceKm(point, city);
    if (km <= nearestKm) {
      nearest = city.id;
      nearestKm = km;
    }
  }
  return nearest;
}

/** Drops the fields only ingestion needs. */
export function toPublicStation(tracked: TrackedStation): Station {
  const { lastReportedAt: _l, locationId: _id, sensors: _s, reportsHourlyMeans: _h, ...station } = tracked;
  return station;
}
