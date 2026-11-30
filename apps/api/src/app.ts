import cors from '@fastify/cors';
import {
  NOWCAST_HOURS,
  type City,
  type CityReading,
  type HistoryResponse,
  type LatestResponse,
  type SourceInfo,
} from '@saans/core';
import Fastify, { type FastifyInstance } from 'fastify';
import { findCity } from './cities.js';
import { LAST_INGEST_KEY } from './ingest.js';
import { buildReading, toHistoryPoint } from './readings.js';
import type { ObservationStore } from './store.js';

export interface AppDeps {
  store: ObservationStore;
  cities: readonly City[];
  source: SourceInfo;
  logger?: boolean;
}

const MAX_HISTORY_HOURS = 24 * 30;
const CACHE_HEADER = 'public, max-age=300';

const cityParams = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', pattern: '^[a-z0-9-]{1,64}$' } },
} as const;

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const { store, cities, source } = deps;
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
    ],
    source,
  }));

  app.get('/health', async () => ({
    status: 'ok',
    observations: store.count(),
    lastIngestAt: store.getMeta(LAST_INGEST_KEY),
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
    { schema: { params: cityParams } },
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
    {
      schema: {
        params: cityParams,
        querystring: {
          type: 'object',
          properties: {
            hours: { type: 'integer', minimum: 1, maximum: MAX_HISTORY_HOURS, default: 72 },
          },
        },
      },
    },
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

  return app;
}
