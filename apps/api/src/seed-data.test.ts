import { describe, expect, it } from 'vitest';
import { readSeedEntries } from './seed-data.ts';

describe('readSeedEntries', () => {
  it('converts all 14 fictional fixture rows to API entities', () => {
    const seedEntries = readSeedEntries();

    expect(seedEntries).toHaveLength(14);
    expect(new Set(seedEntries.map(({ seedKey }) => seedKey)).size).toBe(14);
    expect(seedEntries[0].entry).toMatchObject({
      taskDescription: 'Start studying for a mathematics exam',
      procrastinationReason: 'feeling_overwhelmed',
      recordedAt: '2026-10-26T00:00:00.000Z',
      ownerId: 'public_demo',
      strategyAttempt: {
        strategyCode: 'break_into_five_minute_step',
        feedback: 'helped',
        feedbackRecordedAt: '2026-10-26T00:00:00.000Z',
      },
    });
    expect(seedEntries[0].entry).not.toHaveProperty('seedKey');
  });

  it('keeps unevaluated attempts and entries without attempts', () => {
    const entries = readSeedEntries().map(({ entry }) => entry);

    expect(entries.filter((entry) => !entry.strategyAttempt)).toHaveLength(2);
    const unevaluated = entries.find(
      (entry) => entry.strategyAttempt?.feedback === null,
    );
    expect(unevaluated?.strategyAttempt?.feedbackRecordedAt).toBeNull();
  });
});
