// Functions that call the backend live here. Personal data is never sent.

import { DEFAULT_DEMO_QUERY, type DemoDataQuery, type DemoEntry } from './types.ts';

export interface VersionInfo {
  name: string;
  version: string;
}

export async function fetchVersion(signal?: AbortSignal): Promise<VersionInfo> {
  // A relative URL: in development Vite forwards /api/* to the Express server.
  const response = await fetch('/api/version', { signal });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return (await response.json()) as VersionInfo;
}

interface DemoEntriesResponse {
  entries: DemoEntry[];
}

export async function fetchDemoEntries(
  query: DemoDataQuery = DEFAULT_DEMO_QUERY,
  signal?: AbortSignal,
): Promise<DemoEntry[]> {
  // Only the four Demo Data Explorer parameters are ever sent. Personal entries,
  // Strategy Attempts, Strategy Feedback and insights never enter this URL.
  const params = new URLSearchParams();
  const q = (query.q ?? '').trim();
  if (q !== '') params.set('q', q);
  if (query.reason) params.set('reason', query.reason);
  if (query.sort && query.sort !== 'newest') params.set('sort', query.sort);
  if (query.sort === 'title_az' && query.locale) params.set('locale', query.locale);

  const search = params.toString();
  const url = search === '' ? '/api/demo/entries' : `/api/demo/entries?${search}`;
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  const body = (await response.json()) as DemoEntriesResponse;
  if (!Array.isArray(body.entries)) {
    throw new Error('Demo Data response has no entries array');
  }
  return body.entries;
}
