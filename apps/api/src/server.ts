import './net.js';
import { buildApp } from './app.js';
import { CITIES } from './cities.js';
import { loadConfig } from './config.js';
import { runIngest } from './ingest.js';
import { createOpenMeteoSource } from './sources/open-meteo.js';
import { ObservationStore } from './store.js';

const config = loadConfig();
const store = new ObservationStore(config.dbPath);
const source = createOpenMeteoSource();
const app = await buildApp({ store, cities: CITIES, source: source.info, logger: true });

let ingesting = false;
async function ingest(): Promise<void> {
  if (ingesting) return;
  ingesting = true;
  try {
    const count = await runIngest(source, store, CITIES);
    app.log.info({ count, source: source.info.id }, 'ingest complete');
  } catch (error) {
    app.log.error({ err: error }, 'ingest failed');
  } finally {
    ingesting = false;
  }
}

await app.listen({ port: config.port, host: config.host });
void ingest();
const timer = setInterval(() => void ingest(), config.ingestIntervalMinutes * 60_000);

async function shutdown(signal: string): Promise<void> {
  app.log.info({ signal }, 'shutting down');
  clearInterval(timer);
  await app.close();
  store.close();
  process.exit(0);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
