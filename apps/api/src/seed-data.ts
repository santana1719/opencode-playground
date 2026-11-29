// Reads the canonical fictional fixture and converts it to the API entity
// shapes. Shared by the seed command and the local Demo Data repository so a
// fresh checkout shows the same 14 entries without a database setup step.

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { toReasonCode, toStrategyCode, toUtcTimestamp } from './catalog.ts';
import type { ProcrastinationEntry, StrategyFeedback } from './types/demo-entries.ts';

export interface SeedEntryData {
  seedKey: string;
  entry: ProcrastinationEntry;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Missing or invalid ${field} in seed data`);
  }
  return value.trim();
}

function parseFeedback(value: unknown): StrategyFeedback | null {
  if (value === null) return null;
  if (value === 'helped' || value === 'partially_helped' || value === 'not_helped') return value;
  throw new Error(`Invalid Strategy Feedback in seed data: ${String(value)}`);
}

function mapSeedEntry(value: unknown): SeedEntryData {
  if (!isRecord(value)) throw new Error('Invalid Procrastination Entry in seed data');

  const taskDescription = requireString(value.taskDescription, 'taskDescription');
  if (taskDescription.length > 500) {
    throw new Error('Task Description in seed data is longer than 500 characters');
  }

  const procrastinationReason = toReasonCode(requireString(value.procrastinationReason, 'procrastinationReason'));
  const recordedAt = toUtcTimestamp(requireString(value.recordedOn, 'recordedOn'));
  const seedKey = requireString(value.seedKey, 'seedKey');
  const id = randomUUID();

  let strategyAttempt: ProcrastinationEntry['strategyAttempt'];
  if (value.strategyAttempt !== null && value.strategyAttempt !== undefined) {
    if (!isRecord(value.strategyAttempt)) throw new Error('Invalid Strategy Attempt in seed data');
    const feedback = parseFeedback(value.strategyAttempt.feedback);
    const feedbackDate = value.strategyAttempt.feedbackRecordedOn;
    if (feedback === null && feedbackDate !== null) {
      throw new Error('Unevaluated Strategy Attempt has a feedback date in seed data');
    }
    if (feedback !== null && typeof feedbackDate !== 'string') {
      throw new Error('Evaluated Strategy Attempt has no feedback date in seed data');
    }
    strategyAttempt = {
      id: randomUUID(),
      entryId: id,
      strategyCode: toStrategyCode(requireString(value.strategyAttempt.strategy, 'strategy')),
      feedback,
      feedbackRecordedAt: feedbackDate === null ? null : toUtcTimestamp(feedbackDate as string),
    };
  }

  return {
    seedKey,
    entry: {
      id,
      taskDescription,
      procrastinationReason,
      recordedAt,
      ownerId: 'public_demo',
      ...(strategyAttempt ? { strategyAttempt } : {}),
    },
  };
}

export function readSeedEntries(): SeedEntryData[] {
  const seedFile = new URL('../../../data/seed.json', import.meta.url);
  const parsed: unknown = JSON.parse(readFileSync(seedFile, 'utf8'));
  if (!isRecord(parsed) || !Array.isArray(parsed.procrastinationEntries)) {
    throw new Error('Seed data must contain a procrastinationEntries array');
  }
  return parsed.procrastinationEntries.map(mapSeedEntry);
}
