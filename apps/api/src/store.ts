import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Station } from '@saans/core';
import type { HourlyValues, Observation, StationObservation } from './sources/types.js';

interface HourlyRow {
  source_id: string;
  time: string;
  pm25: number | null;
  pm10: number | null;
}

interface ObservationRow extends HourlyRow {
  city_id: string;
}

interface StationObservationRow extends HourlyRow {
  station_id: string;
}

interface StationRow {
  id: string;
  city_id: string | null;
  name: string;
  name_ur: string | null;
  lat: number;
  lon: number;
  instrument: string;
  is_reference_monitor: number;
  attribution: string;
  url: string;
}

function toStation(row: StationRow): Station {
  return {
    id: row.id,
    cityId: row.city_id,
    name: row.name,
    nameUr: row.name_ur,
    lat: row.lat,
    lon: row.lon,
    instrument: row.instrument,
    isReferenceMonitor: row.is_reference_monitor === 1,
    attribution: row.attribution,
    url: row.url,
  };
}

function hourlyValues(row: HourlyRow): HourlyValues {
  return {
    sourceId: row.source_id,
    time: row.time,
    pm25: row.pm25,
    pm10: row.pm10,
  };
}

function fromRow(row: ObservationRow): Observation {
  return { cityId: row.city_id, ...hourlyValues(row) };
}

function fromStationRow(row: StationObservationRow): StationObservation {
  return { stationId: row.station_id, ...hourlyValues(row) };
}

/**
 * Hourly observations in SQLite (Node's built-in driver, no native build step).
 * This table is the historical dataset that the API serves and that we can export later.
 */
export class ObservationStore {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS observations (
        city_id   TEXT NOT NULL,
        source_id TEXT NOT NULL,
        time      TEXT NOT NULL,
        pm25      REAL,
        pm10      REAL,
        PRIMARY KEY (city_id, source_id, time)
      );
      CREATE TABLE IF NOT EXISTS stations (
        id                   TEXT PRIMARY KEY,
        city_id              TEXT,
        name                 TEXT NOT NULL,
        name_ur              TEXT,
        lat                  REAL NOT NULL,
        lon                  REAL NOT NULL,
        instrument           TEXT NOT NULL,
        is_reference_monitor INTEGER NOT NULL,
        attribution          TEXT NOT NULL,
        url                  TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS station_observations (
        station_id TEXT NOT NULL,
        source_id  TEXT NOT NULL,
        time       TEXT NOT NULL,
        pm25       REAL,
        pm10       REAL,
        PRIMARY KEY (station_id, source_id, time)
      );
      CREATE TABLE IF NOT EXISTS meta (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
  }

  /** Inserts or updates rows. Re-ingesting the same hours is safe. */
  upsert(observations: readonly Observation[]): number {
    const statement = this.db.prepare(`
      INSERT INTO observations (city_id, source_id, time, pm25, pm10)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (city_id, source_id, time)
      DO UPDATE SET pm25 = excluded.pm25, pm10 = excluded.pm10
    `);

    this.transaction(() => {
      for (const o of observations) statement.run(o.cityId, o.sourceId, o.time, o.pm25, o.pm10);
    });
    return observations.length;
  }

  /** Adds stations or updates their details. Stations that disappear upstream stay, with their history. */
  saveStations(stations: readonly Station[]): void {
    const statement = this.db.prepare(`
      INSERT INTO stations (id, city_id, name, name_ur, lat, lon, instrument, is_reference_monitor, attribution, url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO UPDATE SET
        city_id = excluded.city_id, name = excluded.name, name_ur = excluded.name_ur,
        lat = excluded.lat, lon = excluded.lon, instrument = excluded.instrument,
        is_reference_monitor = excluded.is_reference_monitor,
        attribution = excluded.attribution, url = excluded.url
    `);
    this.transaction(() => {
      for (const s of stations) {
        statement.run(
          s.id,
          s.cityId,
          s.name,
          s.nameUr,
          s.lat,
          s.lon,
          s.instrument,
          s.isReferenceMonitor ? 1 : 0,
          s.attribution,
          s.url,
        );
      }
    });
  }

  station(id: string): Station | null {
    const row = this.db.prepare('SELECT * FROM stations WHERE id = ?').get(id) as unknown as StationRow | undefined;
    return row ? toStation(row) : null;
  }

  /** Stations with at least one hour at or after `since`, by name. */
  activeStations(sourceId: string, since: Date): Station[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM stations
         WHERE id IN (SELECT station_id FROM station_observations WHERE source_id = ? AND time >= ?)
         ORDER BY name, id`,
      )
      .all(sourceId, since.toISOString()) as unknown as StationRow[];
    return rows.map(toStation);
  }

  /** Like `upsert`, for ground stations. They have their own table so they can't reach city readings. */
  upsertStationObservations(observations: readonly StationObservation[]): number {
    const statement = this.db.prepare(`
      INSERT INTO station_observations (station_id, source_id, time, pm25, pm10)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (station_id, source_id, time)
      DO UPDATE SET pm25 = excluded.pm25, pm10 = excluded.pm10
    `);

    this.transaction(() => {
      for (const o of observations) statement.run(o.stationId, o.sourceId, o.time, o.pm25, o.pm10);
    });
    return observations.length;
  }

  private transaction(run: () => void): void {
    this.db.exec('BEGIN');
    try {
      run();
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  /** The newest `limit` rows for a city, most recent first. */
  latest(cityId: string, sourceId: string, limit: number): Observation[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM observations
         WHERE city_id = ? AND source_id = ?
         ORDER BY time DESC
         LIMIT ?`,
      )
      .all(cityId, sourceId, limit) as unknown as ObservationRow[];
    return rows.map(fromRow);
  }

  /** Rows at or after `since`, oldest first. */
  since(cityId: string, sourceId: string, since: Date): Observation[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM observations
         WHERE city_id = ? AND source_id = ? AND time >= ?
         ORDER BY time ASC`,
      )
      .all(cityId, sourceId, since.toISOString()) as unknown as ObservationRow[];
    return rows.map(fromRow);
  }

  /** The newest `limit` rows for a station, most recent first. */
  latestForStation(stationId: string, sourceId: string, limit: number): StationObservation[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM station_observations
         WHERE station_id = ? AND source_id = ?
         ORDER BY time DESC
         LIMIT ?`,
      )
      .all(stationId, sourceId, limit) as unknown as StationObservationRow[];
    return rows.map(fromStationRow);
  }

  /** Station rows at or after `since`, oldest first. */
  sinceForStation(stationId: string, sourceId: string, since: Date): StationObservation[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM station_observations
         WHERE station_id = ? AND source_id = ? AND time >= ?
         ORDER BY time ASC`,
      )
      .all(stationId, sourceId, since.toISOString()) as unknown as StationObservationRow[];
    return rows.map(fromStationRow);
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM observations').get() as { n: number };
    return row.n;
  }

  countStationObservations(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM station_observations').get() as { n: number };
    return row.n;
  }

  getMeta(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as
      | { value: string }
      | undefined;
    return row?.value ?? null;
  }

  setMeta(key: string, value: string): void {
    this.db
      .prepare(
        `INSERT INTO meta (key, value) VALUES (?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      )
      .run(key, value);
  }

  close(): void {
    this.db.close();
  }
}
