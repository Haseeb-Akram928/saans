import cors from '@fastify/cors';
import {
  NOWCAST_HOURS,
  type City,
  type CityReading,
  type HistoryResponse,
  type LatestResponse,
  type SourceInfo,
  type StationHistoryResponse,
  type StationsResponse,
} from '@saans/core';
import Fastify, { type FastifyInstance } from 'fastify';
import { findCity } from './cities.js';
import { LAST_INGEST_KEY, LAST_STATION_INGEST_KEY } from './ingest.js';
import { buildReading, buildStationReadings, toHistoryPoint } from './readings.js';
import type { ObservationStore } from './store.js';

export interface AppDeps {
  store: ObservationStore;
  cities: readonly City[];
  source: SourceInfo;
  stationSource: SourceInfo;
  now?: () => Date;
  logger?: boolean;
}

const MAX_HISTORY_HOURS = 24 * 30;
/** Stations silent for longer than this are left out of the list. Their history stays available. */
const STATION_LIST_DAYS = 7;
const CACHE_HEADER = 'public, max-age=300';

const idParams = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', pattern: '^[a-z0-9-]{1,64}$' } },
} as const;

const historyQuery = {
  type: 'object',
  properties: {
    hours: { type: 'integer', minimum: 1, maximum: MAX_HISTORY_HOURS, default: 72 },
  },
} as const;

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const { store, cities, source, stationSource, now = () => new Date() } = deps;
  const app = Fastify({ logger: deps.logger ?? false });

  await app.register(cors, { origin: true, methods: ['GET'] });

  const readingFor = (city: City): CityReading | null =>
    buildReading(city, store.latest(city.id, source.id, NOWCAST_HOURS));

  app.get('/', async () => ({
    name: 'Saans API',
    description: 'Open air-quality data for Pakistan',
    endpoints: [
      'GET /health',
      'GET /v1/cities',
      'GET /v1/latest',
      'GET /v1/cities/:id',
      `GET /v1/cities/:id/history?hours=1..${MAX_HISTORY_HOURS}`,
      'GET /v1/stations',
      `GET /v1/stations/:id/history?hours=1..${MAX_HISTORY_HOURS}`,
    ],
    source,
    stationSource,
  }));

  app.get('/health', async () => ({
    status: 'ok',
    observations: store.count(),
    lastIngestAt: store.getMeta(LAST_INGEST_KEY),
    stationObservations: store.countStationObservations(),
    lastStationIngestAt: store.getMeta(LAST_STATION_INGEST_KEY),
  }));

  app.get('/v1/cities', async (_request, reply) => {
    reply.header('cache-control', CACHE_HEADER);
    return { cities };
  });

  app.get('/v1/latest', async (_request, reply): Promise<LatestResponse> => {
    const readings = cities
      .map(readingFor)
      .filter((r): r is CityReading => r !== null)
      .sort((a, b) => b.aqi - a.aqi);

    reply.header('cache-control', CACHE_HEADER);
    return { generatedAt: new Date().toISOString(), sources: [source], readings };
  });

  app.get<{ Params: { id: string } }>(
    '/v1/cities/:id',
    { schema: { params: idParams } },
    async (request, reply) => {
      const city = findCity(cities, request.params.id);
      if (!city) return reply.code(404).send({ error: 'Unknown city' });

      const reading = readingFor(city);
      if (!reading) return reply.code(503).send({ error: 'No recent data for this city yet' });

      reply.header('cache-control', CACHE_HEADER);
      return reading;
    },
  );

  app.get<{ Params: { id: string }; Querystring: { hours: number } }>(
    '/v1/cities/:id/history',
    { schema: { params: idParams, querystring: historyQuery } },
    async (request, reply): Promise<HistoryResponse | undefined> => {
      const city = findCity(cities, request.params.id);
      if (!city) {
        reply.code(404).send({ error: 'Unknown city' });
        return;
      }

      const { hours } = request.query;
      const since = new Date(Date.now() - hours * 3_600_000);
      const points = store.since(city.id, source.id, since).map(toHistoryPoint);

      reply.header('cache-control', CACHE_HEADER);
      return { city, hours, sourceId: source.id, points };
    },
  );

  app.get('/v1/stations', async (_request, reply): Promise<StationsResponse> => {
    const generatedAt = now();
    const since = new Date(generatedAt.getTime() - STATION_LIST_DAYS * 24 * 3_600_000);
    const stations = store.activeStations(stationSource.id, since).map((station) => ({
      station,
      recent: store.latestForStation(station.id, stationSource.id, NOWCAST_HOURS),
    }));
    const readings = buildStationReadings(stations, generatedAt);

    reply.header('cache-control', CACHE_HEADER);
    return { generatedAt: generatedAt.toISOString(), sources: [stationSource], readings };
  });

  app.get<{ Params: { id: string }; Querystring: { hours: number } }>(
    '/v1/stations/:id/history',
    { schema: { params: idParams, querystring: historyQuery } },
    async (request, reply): Promise<StationHistoryResponse | undefined> => {
      const station = store.station(request.params.id);
      if (!station) {
        reply.code(404).send({ error: 'Unknown station' });
        return;
      }

      const { hours } = request.query;
      const since = new Date(now().getTime() - hours * 3_600_000);
      const points = store.sinceForStation(station.id, stationSource.id, since).map(toHistoryPoint);

      reply.header('cache-control', CACHE_HEADER);
      return { station, hours, sourceId: stationSource.id, points };
    },
  );

  return app;
}
