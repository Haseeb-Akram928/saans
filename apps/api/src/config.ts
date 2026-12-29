export interface Config {
  port: number;
  host: string;
  dbPath: string;
  ingestIntervalMinutes: number;
  /** Null turns ground stations off. */
  openAqApiKey: string | null;
}

function intFromEnv(name: string, fallback: number, min: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < min) {
    throw new Error(`${name} must be an integer >= ${min}, got "${raw}"`);
  }
  return value;
}

export function loadConfig(): Config {
  return {
    port: intFromEnv('PORT', 8787, 1),
    host: process.env.HOST || '0.0.0.0',
    dbPath: process.env.DB_PATH || './data/saans.db',
    ingestIntervalMinutes: intFromEnv('INGEST_INTERVAL_MINUTES', 30, 5),
    openAqApiKey: process.env.OPENAQ_API_KEY?.trim() || null,
  };
}
