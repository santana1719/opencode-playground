import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchDemoEntries } from './api.ts';
import type { DemoEntry } from './types.ts';

function entriesResponse(entries: DemoEntry[] = []): Response {
  return new Response(JSON.stringify({ entries }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchDemoEntries', () => {
  it('keeps the no-query request backward compatible', async () => {
    const fetchMock = vi.fn().mockResolvedValue(entriesResponse());
    vi.stubGlobal('fetch', fetchMock);

    expect(await fetchDemoEntries()).toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith('/api/demo/entries', { signal: undefined });
  });

  it('sends only allowlisted, trimmed Demo Data parameters', async () => {
    const fetchMock = vi.fn().mockResolvedValue(entriesResponse());
    vi.stubGlobal('fetch', fetchMock);

    await fetchDemoEntries({
      q: '  exam  ',
      reason: 'fear_of_failure',
      sort: 'oldest',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/demo/entries?q=exam&reason=fear_of_failure&sort=oldest',
      { signal: undefined },
    );
  });

  it('includes the locale only for title_az sorting', async () => {
    const fetchMock = vi.fn().mockResolvedValue(entriesResponse());
    vi.stubGlobal('fetch', fetchMock);

    await fetchDemoEntries({ q: '', reason: '', sort: 'title_az', locale: 'ua' });

    expect(fetchMock).toHaveBeenCalledWith('/api/demo/entries?sort=title_az&locale=ua', {
      signal: undefined,
    });
  });

  it('drops an empty reason and a default sort', async () => {
    const fetchMock = vi.fn().mockResolvedValue(entriesResponse());
    vi.stubGlobal('fetch', fetchMock);

    await fetchDemoEntries({ q: '   ', reason: '', sort: 'newest', locale: 'ua' });

    expect(fetchMock).toHaveBeenCalledWith('/api/demo/entries', { signal: undefined });
  });

  it('throws for a non-success response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('{}', { status: 400 })),
    );

    await expect(fetchDemoEntries()).rejects.toThrow('Request failed with status 400');
  });
});
