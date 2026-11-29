import { describe, expect, it } from 'vitest';
import { feedbackLabel, reasonLabel, strategyLabel } from './catalog.ts';
import { formatDate, formatDateTime } from './format.ts';
import { dictionaries, translate } from './i18n.ts';
import {
  MESSAGES,
  validateStrategyFeedback,
  validateTaskDescription,
} from './validation.ts';

function expectSameShape(english: unknown, ukrainian: unknown, path = 'dictionary'): void {
  if (typeof english === 'function' || typeof ukrainian === 'function') {
    expect(typeof ukrainian, path).toBe(typeof english);
    return;
  }
  expect(Array.isArray(ukrainian), path).toBe(Array.isArray(english));
  expect(typeof ukrainian, path).toBe(typeof english);

  if (Array.isArray(english) && Array.isArray(ukrainian)) {
    expect(ukrainian, path).toHaveLength(english.length);
    english.forEach((value, index) =>
      expectSameShape(value, ukrainian[index], `${path}[${index}]`),
    );
    return;
  }

  if (
    english !== null &&
    typeof english === 'object' &&
    ukrainian !== null &&
    typeof ukrainian === 'object'
  ) {
    const englishKeys = Object.keys(english).sort();
    expect(Object.keys(ukrainian).sort(), path).toEqual(englishKeys);
    for (const key of englishKeys) {
      const englishValue = (english as Record<string, unknown>)[key];
      const ukrainianValue = (ukrainian as Record<string, unknown>)[key];
      expectSameShape(englishValue, ukrainianValue, `${path}.${key}`);
    }
    return;
  }

  if (typeof ukrainian === 'string') expect(ukrainian.trim(), path).not.toBe('');
}

describe('localization dictionaries', () => {
  it('supports exactly English and Ukrainian with the same keys', () => {
    expect(Object.keys(dictionaries)).toEqual(['en', 'ua']);
    expectSameShape(dictionaries.en, dictionaries.ua);
  });

  it('keeps the exact English messages from docs/requirements.md', () => {
    expect(MESSAGES.emptyDescription).toBe('Enter a task description.');
    expect(MESSAGES.tooLongDescription).toBe('Task description must be 500 characters or fewer.');
    expect(MESSAGES.missingReason).toBe('Choose a procrastination reason.');
    expect(MESSAGES.missingFeedback).toBe('Choose whether the strategy helped.');
    expect(MESSAGES.storageUnavailable).toBe(
      'Personal entries cannot be saved in this browser. Changes will last only until you close this tab.',
    );
    expect(MESSAGES.corruptedData).toBe('Some saved entries could not be read and were skipped.');
    expect(MESSAGES.emptyEntries).toBe('You have no saved entries yet.');
    expect(MESSAGES.insightsEmpty).toBe(
      'No personal entries yet, so there are no insights to show.',
    );
    expect(MESSAGES.demoLoading).toBe('Loading Demo Data...');
    expect(MESSAGES.demoError).toBe(
      'Could not load Demo Data. Your entries are still available.',
    );
  });

  it('keeps the exact Demo Data Explorer strings from docs/requirements.md', () => {
    const en = dictionaries.en.demoData;

    expect(en.searchLabel).toBe('Search demo tasks');
    expect(en.reasonFilterLabel).toBe('Filter by reason');
    expect(en.sortLabel).toBe('Sort demo tasks');
    expect(en.noResults).toBe('No demo entries match your search.');
    expect(en.clearFilters).toBe('Clear filters');
  });

  it('translates validation messages without changing the English default', () => {
    expect(validateTaskDescription('   ')).toBe(MESSAGES.emptyDescription);
    expect(validateTaskDescription('   ', 'ua')).toBe(
      translate('ua').messages.emptyDescription,
    );
    expect(validateTaskDescription('a'.repeat(501), 'ua')).toBe(
      translate('ua').messages.tooLongDescription,
    );
    expect(validateStrategyFeedback('', 'ua')).toBe(translate('ua').messages.missingFeedback);
    expect(translate('ua').messages.emptyDescription).not.toBe(MESSAGES.emptyDescription);
  });

  it('translates catalog labels while keeping codes as identifiers', () => {
    expect(reasonLabel('fear_of_failure')).toBe('Fear of failure');
    expect(reasonLabel('fear_of_failure', 'ua')).toBe('Страх невдачі');
    expect(strategyLabel('write_imperfect_first_draft', 'ua')).toBe(
      'Напишіть перший, недосконалий варіант',
    );
    expect(feedbackLabel('partially_helped', 'ua')).toBe('Частково допомогло');
    expect(Object.keys(dictionaries.ua.reasonLabels)).toEqual(
      Object.keys(dictionaries.en.reasonLabels),
    );
  });
});

describe('locale-aware date formatting', () => {
  it('keeps the published English format', () => {
    expect(formatDate('2026-11-25T00:00:00.000Z')).toBe('25 Nov 2026');
    expect(formatDateTime('2026-11-25T12:34:00.000Z')).toBe('25 Nov 2026, 12:34 UTC');
  });

  it('formats the same stored instant in Ukrainian', () => {
    expect(formatDate('2026-11-25T00:00:00.000Z', 'ua')).toBe('25 лист. 2026 р.');
    expect(formatDateTime('2026-11-25T12:34:00.000Z', 'ua')).toBe(
      '25 лист. 2026 р., 12:34 UTC',
    );
  });
});
