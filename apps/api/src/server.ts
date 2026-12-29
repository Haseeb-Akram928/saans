import './net.js';
import { buildApp } from './app.js';
import { CITIES } from './cities.js';
import { loadConfig } from './config.js';
import { runIngest, runStationIngest } from './ingest.js';
import { createOpenMeteoSource } from './sources/open-meteo.js';
import { OPENAQ_INFO, createOpenAqSource } from './sources/openaq.js';
import { ObservationStore } from './store.js';

const config = loadConfig();
const store = new ObservationStore(config.dbPath);
const source = createOpenMeteoSource();
const stationSource = config.openAqApiKey ? createOpenAqSource({ apiKey: config.openAqApiKey }) : null;
const app = await buildApp({
  store,
  cities: CITIES,
  source: source.info,
  stationSource: OPENAQ_INFO,
  logger: true,
});
if (!stationSource) app.log.info('OPENAQ_API_KEY is not set, skipping ground stations');

/** Skips a run while the previous one is still going. */
function skipWhileRunning(run: () => Promise<void>): () => Promise<void> {
  let running = false;
  return async () => {
    if (running) return;
    running = true;
    try {
      await run();
    } finally {
      running = false;
    }
  };
}

const ingestCities = skipWhileRunning(async () => {
  try {
    const count = await runIngest(source, store, CITIES);
    app.log.info({ count, source: source.info.id }, 'ingest complete');
  } catch (error) {
    app.log.error({ err: error }, 'ingest failed');
  }
});

// Runs separately from the cities: the first run takes minutes because of OpenAQ's rate limit.
const ingestStations = skipWhileRunning(async () => {
  if (!stationSource) return;
  try {
    const { failures, ...counts } = await runStationIngest(stationSource, store, CITIES);
    app.log.info({ ...counts, failed: failures.length, source: stationSource.info.id }, 'station ingest complete');
    for (const { stationId, error } of failures) app.log.warn({ err: error, stationId }, 'station skipped');
  } catch (error) {
    app.log.error({ err: error }, 'station ingest failed');
  }
});

function ingest(): void {
  void ingestCities();
  void ingestStations();
}

await app.listen({ port: config.port, host: config.host });
ingest();
const timer = setInterval(ingest, config.ingestIntervalMinutes * 60_000);

async function shutdown(signal: string): Promise<void> {
  app.log.info({ signal }, 'shutting down');
  clearInterval(timer);
  await app.close();
  store.close();
  process.exit(0);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
