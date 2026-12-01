/** One-off ingest, e.g. from a cron job or GitHub Action: `npm run ingest -w @saans/api`. */
import './net.js';
import { CITIES } from './cities.js';
import { loadConfig } from './config.js';
import { runIngest } from './ingest.js';
import { createOpenMeteoSource } from './sources/open-meteo.js';
import { ObservationStore } from './store.js';

const store = new ObservationStore(loadConfig().dbPath);
try {
  const count = await runIngest(createOpenMeteoSource(), store, CITIES);
  console.log(`Stored ${count} hourly observations for ${CITIES.length} cities. Total: ${store.count()}`);
} finally {
  store.close();
}
