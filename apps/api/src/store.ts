import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Observation } from './sources/types.js';

interface ObservationRow {
  city_id: string;
  source_id: string;
  time: string;
  pm25: number | null;
  pm10: number | null;
}

function fromRow(row: ObservationRow): Observation {
  return {
    cityId: row.city_id,
    sourceId: row.source_id,
    time: row.time,
    pm25: row.pm25,
    pm10: row.pm10,
  };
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

    this.db.exec('BEGIN');
    try {
      for (const o of observations) {
        statement.run(o.cityId, o.sourceId, o.time, o.pm25, o.pm10);
      }
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
    return observations.length;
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

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM observations').get() as { n: number };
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
