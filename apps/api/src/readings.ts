import {
  NOWCAST_HOURS,
  categoryFor,
  nowcast,
  overallAqi,
  type City,
  type CityReading,
  type HistoryPoint,
} from '@saans/core';
import type { Observation } from './sources/types.js';

const HOUR_MS = 3_600_000;

function round1(value: number | null): number | null {
  return value === null ? null : Math.round(value * 10) / 10;
}

/**
 * Builds the headline reading for a city from its most recent observations
 * (most recent first). Uses NowCast so the number reacts to fast changes
 * the way official AQI sites do.
 */
export function buildReading(city: City, recent: readonly Observation[]): CityReading | null {
  const newest = recent[0];
  if (!newest) return null;

  const newestMs = Date.parse(newest.time);
  const pm25: (number | null)[] = Array(NOWCAST_HOURS).fill(null);
  const pm10: (number | null)[] = Array(NOWCAST_HOURS).fill(null);

  for (const o of recent) {
    const hoursAgo = Math.round((newestMs - Date.parse(o.time)) / HOUR_MS);
    if (hoursAgo < 0 || hoursAgo >= NOWCAST_HOURS) continue;
    pm25[hoursAgo] = o.pm25;
    pm10[hoursAgo] = o.pm10;
  }

  const nowcastPm25 = nowcast(pm25);
  const nowcastPm10 = nowcast(pm10);
  const overall = overallAqi({ pm25: nowcastPm25, pm10: nowcastPm10 });
  if (!overall) return null;

  return {
    city,
    aqi: overall.aqi,
    categoryId: categoryFor(overall.aqi).id,
    dominantPollutant: overall.dominantPollutant,
    exceedsScale: overall.exceedsScale,
    pm25: round1(nowcastPm25),
    pm10: round1(nowcastPm10),
    observedAt: newest.time,
    sourceId: newest.sourceId,
  };
}

/** Per-hour AQI for charts. These are single-hour values, not NowCast. */
export function toHistoryPoint(o: Observation): HistoryPoint {
  return {
    time: o.time,
    pm25: o.pm25,
    pm10: o.pm10,
    aqi: overallAqi({ pm25: o.pm25, pm10: o.pm10 })?.aqi ?? null,
  };
}
