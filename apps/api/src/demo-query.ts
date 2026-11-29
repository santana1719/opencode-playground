// Validation, filtering and deterministic sorting for Demo Data Explorer.
// Sorting happens in application code: the contract does not assume that
// PostgreSQL provides Ukrainian collation, and the repository stays read-only.

import { demoSearchHaystacks, visibleDemoTitle } from './demo-titles.ts';
import {
  InvalidDemoDataQueryError,
  reasonCodes,
  type DemoDataEntry,
  type DemoLocale,
  type DemoSort,
  type ReasonCode,
} from './types/demo-entries.ts';

export interface DemoDataQuery {
  q: string;
  reason: ReasonCode | null;
  sort: DemoSort;
  locale: DemoLocale;
}

const validReasons = new Set<string>(reasonCodes);
const validSorts = new Set<string>(['newest', 'oldest', 'title_az']);
const validLocales = new Set<string>(['en', 'ua']);

function singleValue(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  // Arrays mean duplicate parameters; objects mean a malformed nested query.
  if (typeof value !== 'string') throw new InvalidDemoDataQueryError();
  return value;
}

export function parseDemoDataQuery(query: unknown): DemoDataQuery {
  if (typeof query !== 'object' || query === null) throw new InvalidDemoDataQueryError();
  const source = query as Record<string, unknown>;

  const q = (singleValue(source.q) ?? '').trim();
  const reason = singleValue(source.reason);
  const sort = singleValue(source.sort) ?? 'newest';
  const locale = singleValue(source.locale) ?? 'en';

  if (reason !== undefined && !validReasons.has(reason)) throw new InvalidDemoDataQueryError();
  if (!validSorts.has(sort)) throw new InvalidDemoDataQueryError();
  if (!validLocales.has(locale)) throw new InvalidDemoDataQueryError();

  return {
    q,
    reason: reason === undefined ? null : (reason as ReasonCode),
    sort: sort as DemoSort,
    locale: locale as DemoLocale,
  };
}

const catalogRank = new Map<string, number>(
  reasonCodes.map((code, index) => [code, index]),
);

const collators: Record<DemoLocale, Intl.Collator> = {
  en: new Intl.Collator('en', { sensitivity: 'base', numeric: false }),
  ua: new Intl.Collator('uk', { sensitivity: 'base', numeric: false }),
};

function compareIso(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function compareId(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function compareCatalog(left: DemoDataEntry, right: DemoDataEntry): number {
  const leftRank = catalogRank.get(left.procrastinationReason) ?? Number.MAX_SAFE_INTEGER;
  const rightRank = catalogRank.get(right.procrastinationReason) ?? Number.MAX_SAFE_INTEGER;
  return leftRank - rightRank;
}

export function applyDemoDataQuery(
  entries: readonly DemoDataEntry[],
  query: DemoDataQuery,
): DemoDataEntry[] {
  const needle = query.q.toLocaleLowerCase('uk');

  const matches = entries.filter((entry) => {
    if (query.reason !== null && entry.procrastinationReason !== query.reason) return false;
    if (needle === '') return true;
    return demoSearchHaystacks(entry.taskDescription).some((title) =>
      title.toLocaleLowerCase('uk').includes(needle),
    );
  });

  return matches.sort((left, right) => {
    if (query.sort === 'title_az') {
      const byTitle = collators[query.locale].compare(
        visibleDemoTitle(left.taskDescription, query.locale),
        visibleDemoTitle(right.taskDescription, query.locale),
      );
      if (byTitle !== 0) return byTitle;
      const byDate = -compareIso(left.recordedAt, right.recordedAt);
      return byDate !== 0 ? byDate : compareId(left.id, right.id);
    }

    const byDate =
      query.sort === 'oldest'
        ? compareIso(left.recordedAt, right.recordedAt)
        : -compareIso(left.recordedAt, right.recordedAt);
    if (byDate !== 0) return byDate;

    const byCatalog = compareCatalog(left, right);
    return byCatalog !== 0 ? byCatalog : compareId(left.id, right.id);
  });
}
