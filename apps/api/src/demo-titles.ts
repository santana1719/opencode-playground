// Canonical EN/UA titles for the 14 fictional Demo Data entries.
// data/demo-titles.json is the single source of truth shared with apps/web.
// The API contract does not expose seedKey, so the stored English title is
// the lookup key; unknown titles are returned unchanged.

import { readFileSync } from 'node:fs';
import type { DemoLocale } from './types/demo-entries.ts';

export interface DemoTitleRow {
  seedKey: string;
  en: string;
  ua: string;
}

// This relative path resolves to the checked-in data file both from src/
// (development and Vitest) and from dist/ (the production build on Render).
const titleFile = new URL('../../../data/demo-titles.json', import.meta.url);
const parsed: unknown = JSON.parse(readFileSync(titleFile, 'utf8'));

function isTitleRow(value: unknown): value is DemoTitleRow {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.seedKey === 'string' &&
    typeof row.en === 'string' &&
    typeof row.ua === 'string'
  );
}

if (!Array.isArray(parsed) || !parsed.every(isTitleRow)) {
  throw new Error('data/demo-titles.json is not a valid Demo Data title list.');
}

const rows: readonly DemoTitleRow[] = parsed;
const uaByEnglish = new Map(rows.map((row) => [row.en, row.ua]));

export function visibleDemoTitle(taskDescription: string, locale: DemoLocale): string {
  if (locale === 'en') return taskDescription;
  return uaByEnglish.get(taskDescription) ?? taskDescription;
}

// Search always considers both languages, regardless of the requested sort locale.
export function demoSearchHaystacks(taskDescription: string): readonly string[] {
  const ua = uaByEnglish.get(taskDescription);
  return ua === undefined ? [taskDescription] : [taskDescription, ua];
}
