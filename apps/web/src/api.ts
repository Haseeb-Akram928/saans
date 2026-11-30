import type { LatestResponse } from '@saans/core';

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '/api';

export async function fetchLatest(signal?: AbortSignal): Promise<LatestResponse> {
  const response = await fetch(`${BASE_URL}/v1/latest`, { signal });
  if (!response.ok) throw new Error(`API responded with ${response.status}`);
  return (await response.json()) as LatestResponse;
}
