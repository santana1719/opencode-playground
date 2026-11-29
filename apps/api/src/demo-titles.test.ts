import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { demoSearchHaystacks, visibleDemoTitle } from './demo-titles.ts';

interface SeedTitleRow {
  taskDescription: string;
}

interface TitleRow {
  seedKey: string;
  en: string;
  ua: string;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
}

const seed = readJson<{ procrastinationEntries: SeedTitleRow[] }>('../../../data/seed.json');
const titles = readJson<TitleRow[]>('../../../data/demo-titles.json');

describe('shared Demo Data title data', () => {
  it('covers every canonical seed title exactly once', () => {
    expect(titles).toHaveLength(14);
    expect(titles.map((row) => row.en)).toEqual(
      seed.procrastinationEntries.map((row) => row.taskDescription),
    );
    expect(new Set(titles.map((row) => row.seedKey)).size).toBe(14);
  });

  it('uses the visible title for the requested locale and falls back safely', () => {
    expect(visibleDemoTitle(titles[0].en, 'en')).toBe(titles[0].en);
    expect(visibleDemoTitle(titles[0].en, 'ua')).toBe(titles[0].ua);
    expect(visibleDemoTitle('A personal task', 'ua')).toBe('A personal task');
  });

  it('provides both search haystacks for a canonical entry and English only otherwise', () => {
    expect(demoSearchHaystacks(titles[0].en)).toEqual([titles[0].en, titles[0].ua]);
    expect(demoSearchHaystacks('A personal task')).toEqual(['A personal task']);
  });
});
