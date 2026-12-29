import {
  NOWCAST_HOURS,
  categoryFor,
  nowcast,
  overallAqi,
  type City,
  type CityReading,
  type HistoryPoint,
  type Station,
  type StationReading,
  type StationStatus,
} from '@saans/core';
import type { HourlyValues, Observation, StationObservation } from './sources/types.js';
import { distanceKm } from './stations.js';

const HOUR_MS = 3_600_000;

/** Older than this, a station's newest hour no longer describes the air now. OpenAQ data can arrive a few hours late. */
export const STATION_MAX_AGE_HOURS = 6;

/*
 * Quality rules for stations, set from two days of data from all live Pakistani stations (December 2026).
 * They are deliberately loose: hiding a true reading is as bad as showing a false one.
 */

/** This many equal PM2.5 hours in a row means the sensor is stuck. Healthy ones never went past 3. */
const STUCK_HOURS = 6;
/**
 * A station this many times above or below its neighbours is not believable. Real differences reached
 * 2.7 times: one low station had a second device beside it that agreed.
 */
const OUTLIER_FACTOR = 4;
const NEIGHBOUR_RADIUS_KM = 25;
/** Fewer neighbours or shared hours than this can't show which station is wrong. */
const MIN_NEIGHBOURS = 4;
const MIN_SHARED_HOURS = 6;

function round1(value: number | null): number | null {
  return value === null ? null : Math.round(value * 10) / 10;
}

/** NowCast and AQI from recent hours, most recent first. Null when NowCast needs more hours. */
function currentAqi(recent: readonly HourlyValues[]) {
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

/**
 * Builds the headline reading for a city from its most recent observations
 * (most recent first). Uses NowCast so the number reacts to fast changes
 * the way official AQI sites do.
 */
export function buildReading(city: City, recent: readonly Observation[]): CityReading | null {
  const current = currentAqi(recent);
  return current && { city, ...current };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

function isStuck(recent: readonly HourlyValues[]): boolean {
  const newest = recent.slice(0, STUCK_HOURS);
  return newest.length === STUCK_HOURS && newest.every((o) => o.pm25 !== null && o.pm25 === newest[0]!.pm25);
}

/** Compares each hour with the median of the neighbours in that same hour, so a city-wide spike isn't flagged. */
function isOutlier(recent: readonly HourlyValues[], neighbours: readonly (readonly HourlyValues[])[]): boolean {
  const ratios: number[] = [];
  for (const { time, pm25 } of recent) {
    if (pm25 === null) continue;
    const nearby = neighbours
      .map((rows) => rows.find((o) => o.time === time)?.pm25)
      .filter((value): value is number => typeof value === 'number');
    if (nearby.length < MIN_NEIGHBOURS) continue;
    const typical = median(nearby);
    if (typical > 0) ratios.push(pm25 / typical);
  }
  if (ratios.length < MIN_SHARED_HOURS) return false;
  const ratio = median(ratios);
  return ratio > OUTLIER_FACTOR || ratio < 1 / OUTLIER_FACTOR;
}

/**
 * Builds a ground station's reading from its most recent observations (most recent first).
 * Unlike a modelled city, a sensor can go offline or break, so it gets an AQI only when its
 * newest hour is recent and its values are believable next to its neighbours' recent hours.
 * Returns null when the station has never reported.
 */
export function buildStationReading(
  station: Station,
  recent: readonly StationObservation[],
  now: Date,
  neighbours: readonly (readonly StationObservation[])[] = [],
): StationReading | null {
  const newest = recent[0];
  if (!newest) return null;

  const withoutAqi = (status: Exclude<StationStatus, 'current'>): StationReading => ({
    station,
    status,
    aqi: null,
    categoryId: null,
    dominantPollutant: null,
    exceedsScale: false,
    pm25: null,
    pm10: null,
    observedAt: newest.time,
    sourceId: newest.sourceId,
  });

  if (now.getTime() - Date.parse(newest.time) > STATION_MAX_AGE_HOURS * HOUR_MS) return withoutAqi('stale');
  if (isStuck(recent) || isOutlier(recent, neighbours)) return withoutAqi('suspect');

  const current = currentAqi(recent);
  return current ? { station, status: 'current', ...current } : withoutAqi('insufficient');
}

/** Readings for many stations, each checked against the others within `NEIGHBOUR_RADIUS_KM`. */
export function buildStationReadings(
  stations: readonly { station: Station; recent: readonly StationObservation[] }[],
  now: Date,
): StationReading[] {
  return stations
    .map(({ station, recent }) => {
      const neighbours = stations
        .filter((other) => other.station.id !== station.id && distanceKm(other.station, station) <= NEIGHBOUR_RADIUS_KM)
        .map((other) => other.recent);
      return buildStationReading(station, recent, now, neighbours);
    })
    .filter((reading): reading is StationReading => reading !== null);
}

/** Per-hour AQI for charts. These are single-hour values, not NowCast. */
export function toHistoryPoint(o: HourlyValues): HistoryPoint {
  return {
    time: o.time,
    pm25: o.pm25,
    pm10: o.pm10,
    aqi: overallAqi({ pm25: o.pm25, pm10: o.pm10 })?.aqi ?? null,
  };
}
