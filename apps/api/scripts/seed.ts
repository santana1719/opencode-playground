// Manual, idempotent Demo Data seeding: `npm run db:seed`.
// The immutable seedKey from data/seed.json identifies each row on reseed.

import { Client } from 'pg';
import { readSeedEntries } from '../src/seed-data.ts';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL must be set before running npm run db:seed');
  }

  const seedEntries = readSeedEntries();
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    await client.query('BEGIN');

    for (const { seedKey, entry } of seedEntries) {
      const entryResult = await client.query<{ id: string }>(
        `INSERT INTO demo_procrastination_entries
           (id, seed_key, task_description, procrastination_reason, recorded_at, owner_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (seed_key) DO UPDATE SET
           task_description = EXCLUDED.task_description,
           procrastination_reason = EXCLUDED.procrastination_reason,
           recorded_at = EXCLUDED.recorded_at
         RETURNING id`,
        [
          entry.id,
          seedKey,
          entry.taskDescription,
          entry.procrastinationReason,
          entry.recordedAt,
          entry.ownerId,
        ],
      );

      const entryId = entryResult.rows[0].id;
      const attempt = entry.strategyAttempt;
      if (attempt) {
        await client.query(
          `INSERT INTO demo_strategy_attempts
             (id, entry_id, strategy_code, feedback, feedback_recorded_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (entry_id) DO UPDATE SET
             strategy_code = EXCLUDED.strategy_code,
             feedback = EXCLUDED.feedback,
             feedback_recorded_at = EXCLUDED.feedback_recorded_at`,
          [attempt.id, entryId, attempt.strategyCode, attempt.feedback, attempt.feedbackRecordedAt],
        );
      }
    }

    await client.query('COMMIT');
    console.log(`Seeded ${seedEntries.length} Demo Data entries.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
