// Demo Data reads only. Personal Procrastination Entries and Strategy Attempts
// never reach this layer: they stay in the browser.

import { Pool } from 'pg';
import { readSeedEntries } from '../seed-data.ts';
import type {
  DemoEntriesRepository,
  ProcrastinationEntry,
  ReasonCode,
  StrategyCode,
  StrategyFeedback,
} from '../types/demo-entries.ts';

export class DemoDataUnavailableError extends Error {
  constructor() {
    super('Could not load Demo Data.');
    this.name = 'DemoDataUnavailableError';
  }
}

type EntryRow = {
  id: string;
  task_description: string;
  procrastination_reason: ReasonCode;
  recorded_at: Date;
  owner_id: string;
};

type AttemptRow = {
  id: string;
  entry_id: string;
  strategy_code: StrategyCode;
  feedback: StrategyFeedback | null;
  feedback_recorded_at: Date | null;
};

function toIsoString(value: Date): string {
  return value.toISOString();
}

export function createNeonDemoEntriesRepository(databaseUrl: string): DemoEntriesRepository {
  const pool = new Pool({ connectionString: databaseUrl });

  return {
    async list(): Promise<ProcrastinationEntry[]> {
      const entryRows = await pool.query(
        `SELECT id, task_description, procrastination_reason, recorded_at, owner_id
         FROM demo_procrastination_entries
         ORDER BY recorded_at ASC, id ASC`,
      );
      const attemptRows = await pool.query(
        `SELECT id, entry_id, strategy_code, feedback, feedback_recorded_at
         FROM demo_strategy_attempts`,
      );

      const attempts = new Map<string, AttemptRow>();
      for (const row of attemptRows.rows as AttemptRow[]) {
        attempts.set(row.entry_id, row);
      }

      return (entryRows.rows as EntryRow[]).map((row) => {
        const attempt = attempts.get(row.id);
        return {
          id: row.id,
          taskDescription: row.task_description,
          procrastinationReason: row.procrastination_reason,
          recordedAt: toIsoString(row.recorded_at),
          ownerId: row.owner_id,
          ...(attempt
            ? {
                strategyAttempt: {
                  id: attempt.id,
                  entryId: attempt.entry_id,
                  strategyCode: attempt.strategy_code,
                  feedback: attempt.feedback,
                  feedbackRecordedAt: attempt.feedback_recorded_at
                    ? toIsoString(attempt.feedback_recorded_at)
                    : null,
                },
              }
            : {}),
        };
      });
    },
  };
}

// Local/dev fallback: the same fixture exposed by Neon, read directly from
// data/seed.json. It is read-only and reset on each process start.
export function createSeedDemoEntriesRepository(): DemoEntriesRepository {
  const entries = readSeedEntries().map(({ entry }) => entry);

  return {
    async list(): Promise<ProcrastinationEntry[]> {
      return structuredClone(entries);
    },
  };
}

export function createDemoEntriesRepository(): DemoEntriesRepository {
  const databaseUrl = process.env.DATABASE_URL;
  return databaseUrl
    ? createNeonDemoEntriesRepository(databaseUrl)
    : createSeedDemoEntriesRepository();
}
