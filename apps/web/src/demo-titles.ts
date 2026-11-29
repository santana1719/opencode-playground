// Frontend-only translations for the 14 fictional Demo Data titles.
// data/demo-titles.json is the single source of truth shared with the API;
// it keeps the API response shape unchanged (no seedKey is exposed).
// Personal entries never pass through this module.

import titleRows from '../../../data/demo-titles.json';
import type { Locale } from './types.ts';

export type DemoTitleKey =
  | 'demo-001'
  | 'demo-002'
  | 'demo-003'
  | 'demo-004'
  | 'demo-005'
  | 'demo-006'
  | 'demo-007'
  | 'demo-008'
  | 'demo-009'
  | 'demo-010'
  | 'demo-011'
  | 'demo-012'
  | 'demo-013'
  | 'demo-014';

export const demoTitleKeys: readonly DemoTitleKey[] = titleRows.map(
  (row) => row.seedKey as DemoTitleKey,
);

const uaBySeedKey = new Map<string, string>(
  titleRows.map((row) => [row.seedKey, row.ua]),
);
const uaByEnglish = new Map<string, string>(
  titleRows.map((row) => [row.en, row.ua]),
);

function resolveUaTitle(entry: {
  taskDescription: string;
  seedKey?: unknown;
}): string | undefined {
  if (typeof entry.seedKey === 'string') {
    const bySeedKey = uaBySeedKey.get(entry.seedKey);
    if (bySeedKey !== undefined) return bySeedKey;
  }
  return uaByEnglish.get(entry.taskDescription);
}

export function demoTitle(
  entry: { taskDescription: string; seedKey?: unknown },
  locale: Locale,
): string {
  if (locale === 'en') return entry.taskDescription;
  return resolveUaTitle(entry) ?? entry.taskDescription;
}
