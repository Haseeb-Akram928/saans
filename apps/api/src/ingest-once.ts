/** One-off ingest, e.g. from a cron job or GitHub Action: `npm run ingest -w @saans/api`. */
import './net.js';
import { CITIES } from './cities.js';
import { loadConfig } from './config.js';
import { runIngest, runStationIngest } from './ingest.js';
import { createOpenMeteoSource } from './sources/open-meteo.js';
import { createOpenAqSource } from './sources/openaq.js';
import { ObservationStore } from './store.js';

const config = loadConfig();
const store = new ObservationStore(config.dbPath);
try {
  const count = await runIngest(createOpenMeteoSource(), store, CITIES);
  console.log(`Stored ${count} hourly observations for ${CITIES.length} cities. Total: ${store.count()}`);

  if (config.openAqApiKey) {
    const source = createOpenAqSource({ apiKey: config.openAqApiKey });
    console.log('Fetching ground stations. The first run takes a few minutes because of the OpenAQ rate limit.');
    const { stations, fetched, count: hours, failures } = await runStationIngest(source, store, CITIES);
    console.log(
      `Stored ${hours} hourly observations from ${fetched} of ${stations} ground stations. ` +
        `Total: ${store.countStationObservations()}`,
    );
    for (const { stationId, error } of failures) console.error(`Station ${stationId} failed: ${String(error)}`);
    // One flaky station is normal. Fail only when nothing could be fetched.
    if (failures.length > 0 && fetched === 0) process.exitCode = 1;
  } else {
    console.log('OPENAQ_API_KEY is not set, skipping ground stations.');
  }
} finally {
  store.close();
}
