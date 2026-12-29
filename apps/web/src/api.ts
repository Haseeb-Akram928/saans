import type { LatestResponse, StationsResponse } from '@saans/core';

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '/api';

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, { signal });
  if (!response.ok) throw new Error(`API responded with ${response.status}`);
  return (await response.json()) as T;
}

export function fetchLatest(signal?: AbortSignal): Promise<LatestResponse> {
  return getJson('/v1/latest', signal);
}

export function fetchStations(signal?: AbortSignal): Promise<StationsResponse> {
  return getJson('/v1/stations', signal);
}
