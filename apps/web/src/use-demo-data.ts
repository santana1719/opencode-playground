// Owns the read-only Demo Data request. Personal entries never depend on it.

import { useCallback, useEffect, useState } from 'react';
import { fetchDemoEntries } from './api.ts';
import {
  DEFAULT_DEMO_QUERY,
  type DemoDataQuery,
  type DemoDataQueryPatch,
  type DemoEntry,
  type Locale,
} from './types.ts';

type LoadedResult = {
  key: string;
  status: 'success' | 'error';
  entries: DemoEntry[];
};

export interface DemoDataState {
  status: 'loading' | 'success' | 'error';
  entries: DemoEntry[];
  query: DemoDataQuery;
  setQuery: (patch: DemoDataQueryPatch) => void;
  clearFilters: () => void;
}

export function useDemoData(locale: Locale = 'en'): DemoDataState {
  const [query, setQueryState] = useState<DemoDataQuery>(DEFAULT_DEMO_QUERY);
  const [loaded, setLoaded] = useState<LoadedResult>({ key: '', status: 'success', entries: [] });
  const { q, reason, sort } = query;
  const requestKey = JSON.stringify([q, reason, sort, locale]);

  const setQuery = useCallback((patch: DemoDataQueryPatch) => {
    setQueryState((previous) => ({
      q: patch.q ?? previous.q,
      reason: patch.reason ?? previous.reason,
      sort: patch.sort ?? previous.sort,
    }));
  }, []);

  const clearFilters = useCallback(() => setQueryState(DEFAULT_DEMO_QUERY), []);

  useEffect(() => {
    const controller = new AbortController();
    const activeQuery: DemoDataQuery =
      sort === 'title_az' ? { q, reason, sort, locale } : { q, reason, sort };

    fetchDemoEntries(activeQuery, controller.signal)
      .then((entries) => {
        if (!controller.signal.aborted) setLoaded({ key: requestKey, status: 'success', entries });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoaded({ key: requestKey, status: 'error', entries: [] });
        }
      });

    return () => controller.abort();
  }, [q, reason, sort, locale, requestKey]);

  // A changed query or locale makes the previous result stale immediately.
  const isCurrent = loaded.key === requestKey;

  return {
    status: isCurrent ? loaded.status : 'loading',
    entries: isCurrent ? loaded.entries : [],
    query,
    setQuery,
    clearFilters,
  };
}
