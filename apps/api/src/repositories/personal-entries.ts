import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { strategyByReason } from '../catalog.ts';
import { ValidationError } from '../http-error.ts';
import type { ReasonCode, StrategyCode } from '../types/demo-entries.ts';
import type {
  PersonalAttempt,
  ImportResult,
  PersonalData,
  PersonalDataRepository,
  PersonalEntry,
  RecordedFeedback,
} from '../types/personal-entries.ts';

type PersonalEntryRow = {
  id: string;
  task_description: string;
  procrastination_reason: ReasonCode;
  recorded_at: Date;
  owner_id: string;
};

type PersonalAttemptRow = {
  id: string;
  entry_id: string;
  strategy_code: StrategyCode;
  feedback: RecordedFeedback | null;
  feedback_recorded_at: Date | null;
};

const ENTRIES_QUERY = `
  SELECT id, task_description, procrastination_reason, recorded_at, owner_id
  FROM personal_procrastination_entries
  WHERE user_id = $1
  ORDER BY recorded_at DESC, id ASC
`;

const ATTEMPTS_QUERY = `
  SELECT id, entry_id, strategy_code, feedback, feedback_recorded_at
  FROM personal_strategy_attempts
  WHERE user_id = $1
  ORDER BY entry_id ASC, id ASC
`;

const FIND_ENTRY_QUERY = `
  SELECT id, task_description, procrastination_reason, recorded_at, owner_id
  FROM personal_procrastination_entries
  WHERE id = $1 AND user_id = $2
`;

const INSERT_ENTRY_QUERY = `
  INSERT INTO personal_procrastination_entries
    (id, user_id, task_description, procrastination_reason, recorded_at, owner_id)
  VALUES ($1, $2, $3, $4, $5, $6)
`;

const UPDATE_ENTRY_QUERY = `
  UPDATE personal_procrastination_entries
  SET task_description = $3, updated_at = CURRENT_TIMESTAMP
  WHERE id = $1 AND user_id = $2
  RETURNING id, task_description, procrastination_reason, recorded_at, owner_id
`;

const DELETE_ENTRY_QUERY = `
  DELETE FROM personal_procrastination_entries
  WHERE id = $1 AND user_id = $2
`;

const INSERT_ATTEMPT_QUERY = `
  INSERT INTO personal_strategy_attempts
    (id, user_id, entry_id, strategy_code, feedback, feedback_recorded_at)
  VALUES ($1, $2, $3, $4, NULL, NULL)
  ON CONFLICT (entry_id) DO NOTHING
`;

const FIND_ATTEMPT_QUERY = `
  SELECT id, entry_id, strategy_code, feedback, feedback_recorded_at
  FROM personal_strategy_attempts
  WHERE id = $1 AND user_id = $2
`;

const FIND_ATTEMPT_FOR_ENTRY_QUERY = `
  SELECT id, entry_id, strategy_code, feedback, feedback_recorded_at
  FROM personal_strategy_attempts
  WHERE user_id = $1 AND entry_id = $2
`;

const UPDATE_FEEDBACK_QUERY = `
  UPDATE personal_strategy_attempts
  SET feedback = $3, feedback_recorded_at = $4, updated_at = CURRENT_TIMESTAMP
  WHERE id = $1 AND user_id = $2 AND feedback IS NULL
  RETURNING id, entry_id, strategy_code, feedback, feedback_recorded_at
`;

const DELETE_ATTEMPT_QUERY = `
  DELETE FROM personal_strategy_attempts
  WHERE id = $1 AND user_id = $2
`;

const IMPORTED_ATTEMPT_PARENT_QUERY = `
  SELECT entry_id FROM personal_strategy_attempts WHERE user_id = $1 AND guest_id = $2
`;

let pool: Pool | undefined;

function getPool(): Pool {
  if (pool === undefined) {
    const connectionString = process.env.DATABASE_URL;
    if (typeof connectionString !== 'string' || connectionString.trim() === '') {
      throw new Error('DATABASE_URL is not set.');
    }
    pool = new Pool({ connectionString });
  }
  return pool;
}

function mapEntry(row: PersonalEntryRow): PersonalEntry {
  return {
    id: row.id,
    taskDescription: row.task_description,
    procrastinationReason: row.procrastination_reason,
    recordedAt: row.recorded_at.toISOString(),
    ownerId: row.owner_id,
  };
}

function mapAttempt(row: PersonalAttemptRow): PersonalAttempt {
  return {
    id: row.id,
    entryId: row.entry_id,
    strategyCode: row.strategy_code,
    feedback: row.feedback,
    feedbackRecordedAt:
      row.feedback_recorded_at === null ? null : row.feedback_recorded_at.toISOString(),
  };
}

function isDuplicate(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';
}

function importCounts(): ImportResult {
  return { entries: { imported: 0, skipped: 0 }, attempts: { imported: 0, skipped: 0 } };
}

function requireMatchingStrategy(reason: ReasonCode, attempt: PersonalAttempt): void {
  if (strategyByReason[reason] !== attempt.strategyCode) {
    throw new ValidationError('Guest strategy does not match the account entry.');
  }
}

function requireMatchingReference(existing: string | undefined, entryId: string): void {
  if (existing !== undefined && existing !== entryId) {
    throw new ValidationError('Guest attempt already refers to a different entry.');
  }
}

export function createPgPersonalDataRepository(poolProvider = getPool): PersonalDataRepository {
  return {
    async importGuestData(userId, data) {
      const client = await poolProvider().connect();
      const counts = importCounts();
      let discardClient = false;
      try {
        await client.query('BEGIN');
        const parents = new Map<string, { id: string; procrastination_reason: ReasonCode }>();
        // Consistent lock order for overlapping imports.
        for (const entry of [...data.entries].sort((a, b) => a.id.localeCompare(b.id))) {
          const inserted = await client.query(`
            INSERT INTO personal_procrastination_entries
              (id, user_id, task_description, procrastination_reason, recorded_at, owner_id, guest_id)
            VALUES ($1, $2, $3, $4, $5, $2, $6)
            ON CONFLICT (user_id, guest_id) DO NOTHING
          `, [randomUUID(), userId, entry.taskDescription, entry.procrastinationReason, entry.recordedAt, entry.id]);
          const parent = await client.query<{ id: string; procrastination_reason: ReasonCode }>(`
            SELECT id, procrastination_reason FROM personal_procrastination_entries
            WHERE user_id = $1 AND guest_id = $2 FOR UPDATE
          `, [userId, entry.id]);
          if (!parent.rows[0]) throw new ValidationError('Guest entry is no longer available.');
          parents.set(entry.id, parent.rows[0]);
          counts.entries[inserted.rowCount === 1 ? 'imported' : 'skipped']++;
        }
        for (const attempt of data.attempts) {
          const parent = parents.get(attempt.entryId);
          if (!parent) throw new ValidationError('Missing guest entry reference.');
          const existing = await client.query<{ entry_id: string }>(IMPORTED_ATTEMPT_PARENT_QUERY, [userId, attempt.id]);
          const existingParent = existing.rows[0]?.entry_id;
          requireMatchingReference(existingParent, parent.id);
          if (existingParent !== undefined) {
            counts.attempts.skipped++;
            continue;
          }
          requireMatchingStrategy(parent.procrastination_reason, attempt);
          const inserted = await client.query(`
            INSERT INTO personal_strategy_attempts
              (id, user_id, entry_id, strategy_code, feedback, feedback_recorded_at, guest_id)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            ON CONFLICT DO NOTHING
          `, [randomUUID(), userId, parent.id, attempt.strategyCode, attempt.feedback, attempt.feedbackRecordedAt, attempt.id]);
          if (inserted.rowCount !== 1) {
            const concurrent = await client.query<{ entry_id: string }>(IMPORTED_ATTEMPT_PARENT_QUERY, [userId, attempt.id]);
            requireMatchingReference(concurrent.rows[0]?.entry_id, parent.id);
          }
          counts.attempts[inserted.rowCount === 1 ? 'imported' : 'skipped']++;
        }
        await client.query('COMMIT');
        return counts;
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch {
          discardClient = true;
        }
        throw error;
      } finally {
        client.release(discardClient);
      }
    },
    async findAll(userId: string): Promise<PersonalData> {
      const activePool = getPool();
      const [entries, attempts] = await Promise.all([
        activePool.query<PersonalEntryRow>(ENTRIES_QUERY, [userId]),
        activePool.query<PersonalAttemptRow>(ATTEMPTS_QUERY, [userId]),
      ]);
      return {
        entries: entries.rows.map(mapEntry),
        attempts: attempts.rows.map(mapAttempt),
      };
    },

    async insertEntry(userId: string, entry: PersonalEntry): Promise<void> {
      await getPool().query(INSERT_ENTRY_QUERY, [
        entry.id,
        userId,
        entry.taskDescription,
        entry.procrastinationReason,
        new Date(entry.recordedAt),
        userId,
      ]);
    },

    async findEntry(userId: string, entryId: string): Promise<PersonalEntry | null> {
      const result = await getPool().query<PersonalEntryRow>(FIND_ENTRY_QUERY, [entryId, userId]);
      return result.rows[0] === undefined ? null : mapEntry(result.rows[0]);
    },

    async updateEntry(
      userId: string,
      entryId: string,
      taskDescription: string,
    ): Promise<PersonalEntry | null> {
      const result = await getPool().query<PersonalEntryRow>(UPDATE_ENTRY_QUERY, [
        entryId,
        userId,
        taskDescription,
      ]);
      return result.rows[0] === undefined ? null : mapEntry(result.rows[0]);
    },

    async deleteEntry(userId: string, entryId: string): Promise<boolean> {
      const result = await getPool().query(DELETE_ENTRY_QUERY, [entryId, userId]);
      return (result.rowCount ?? 0) > 0;
    },

    async insertAttempt(userId: string, attempt: PersonalAttempt): Promise<boolean> {
      try {
        const result = await getPool().query(INSERT_ATTEMPT_QUERY, [
          attempt.id,
          userId,
          attempt.entryId,
          attempt.strategyCode,
        ]);
        return (result.rowCount ?? 0) > 0;
      } catch (error: unknown) {
        if (isDuplicate(error)) return false;
        throw error;
      }
    },

    async findAttempt(userId: string, attemptId: string): Promise<PersonalAttempt | null> {
      const result = await getPool().query<PersonalAttemptRow>(FIND_ATTEMPT_QUERY, [
        attemptId,
        userId,
      ]);
      return result.rows[0] === undefined ? null : mapAttempt(result.rows[0]);
    },

    async findAttemptForEntry(
      userId: string,
      entryId: string,
    ): Promise<PersonalAttempt | null> {
      const result = await getPool().query<PersonalAttemptRow>(FIND_ATTEMPT_FOR_ENTRY_QUERY, [
        userId,
        entryId,
      ]);
      return result.rows[0] === undefined ? null : mapAttempt(result.rows[0]);
    },

    async updateFeedback(
      userId: string,
      attemptId: string,
      feedback: RecordedFeedback,
      feedbackRecordedAt: string,
    ): Promise<PersonalAttempt | null> {
      const result = await getPool().query<PersonalAttemptRow>(UPDATE_FEEDBACK_QUERY, [
        attemptId,
        userId,
        feedback,
        new Date(feedbackRecordedAt),
      ]);
      return result.rows[0] === undefined ? null : mapAttempt(result.rows[0]);
    },

    async deleteAttempt(userId: string, attemptId: string): Promise<boolean> {
      const result = await getPool().query(DELETE_ATTEMPT_QUERY, [attemptId, userId]);
      return (result.rowCount ?? 0) > 0;
    },
  };
}

function copyEntry(entry: PersonalEntry): PersonalEntry {
  return { ...entry };
}

function copyAttempt(attempt: PersonalAttempt): PersonalAttempt {
  return { ...attempt };
}

export function createInMemoryPersonalDataRepository(): PersonalDataRepository {
  const entriesByUser = new Map<string, Map<string, PersonalEntry>>();
  const attemptsByUser = new Map<string, Map<string, PersonalAttempt>>();
  const guestEntries = new WeakMap<PersonalEntry, string>();
  const guestAttempts = new WeakMap<PersonalAttempt, string>();

  function userEntries(userId: string): Map<string, PersonalEntry> {
    let entries = entriesByUser.get(userId);
    if (entries === undefined) {
      entries = new Map<string, PersonalEntry>();
      entriesByUser.set(userId, entries);
    }
    return entries;
  }

  function userAttempts(userId: string): Map<string, PersonalAttempt> {
    let attempts = attemptsByUser.get(userId);
    if (attempts === undefined) {
      attempts = new Map<string, PersonalAttempt>();
      attemptsByUser.set(userId, attempts);
    }
    return attempts;
  }

  function ownedEntry(userId: string, entryId: string): PersonalEntry | null {
    const entry = userEntries(userId).get(entryId);
    return entry !== undefined && entry.ownerId === userId ? copyEntry(entry) : null;
  }

  return {
    async importGuestData(userId, data) {
      const counts = importCounts();
      const entries = new Map(userEntries(userId));
      const attempts = new Map(userAttempts(userId));
      const parents = new Map<string, PersonalEntry>();
      const entrySources = new Map([...entries.values()].map(entry => [guestEntries.get(entry), entry]));
      const attemptSources = new Map([...attempts.values()].map(attempt => [guestAttempts.get(attempt), attempt]));
      const occupied = new Set([...attempts.values()].map(attempt => attempt.entryId));
      for (const entry of data.entries) {
        const existing = entrySources.get(entry.id);
        const parent = existing ?? { ...entry, id: randomUUID(), ownerId: userId };
        if (!existing) {
          entries.set(parent.id, parent);
          guestEntries.set(parent, entry.id);
        }
        parents.set(entry.id, parent);
        counts.entries[existing ? 'skipped' : 'imported']++;
      }
      for (const attempt of data.attempts) {
        const parent = parents.get(attempt.entryId);
        if (!parent) throw new ValidationError('Missing guest entry reference.');
        const existingParent = attemptSources.get(attempt.id)?.entryId;
        requireMatchingReference(existingParent, parent.id);
        if (existingParent === undefined) requireMatchingStrategy(parent.procrastinationReason, attempt);
        if (occupied.has(parent.id)) {
          counts.attempts.skipped++;
        } else {
          const saved = { ...attempt, id: randomUUID(), entryId: parent.id };
          attempts.set(saved.id, saved);
          guestAttempts.set(saved, attempt.id);
          occupied.add(parent.id);
          counts.attempts.imported++;
        }
      }
      entriesByUser.set(userId, entries);
      attemptsByUser.set(userId, attempts);
      return counts;
    },
    async findAll(userId: string): Promise<PersonalData> {
      return {
        entries: [...userEntries(userId).values()]
          .map(copyEntry)
          .sort((left, right) => right.recordedAt.localeCompare(left.recordedAt)),
        attempts: [...userAttempts(userId).values()].map(copyAttempt),
      };
    },

    async insertEntry(userId: string, entry: PersonalEntry): Promise<void> {
      userEntries(userId).set(entry.id, copyEntry({ ...entry, ownerId: userId }));
    },

    async findEntry(userId: string, entryId: string): Promise<PersonalEntry | null> {
      return ownedEntry(userId, entryId);
    },

    async updateEntry(
      userId: string,
      entryId: string,
      taskDescription: string,
    ): Promise<PersonalEntry | null> {
      const entry = ownedEntry(userId, entryId);
      if (entry === null) return null;
      const updated = copyEntry({ ...entry, taskDescription });
      const entries = userEntries(userId);
      const source = guestEntries.get(entries.get(entryId)!);
      if (source) guestEntries.set(updated, source);
      entries.set(entryId, updated);
      return updated;
    },

    async deleteEntry(userId: string, entryId: string): Promise<boolean> {
      const entries = userEntries(userId);
      if (!entries.delete(entryId)) return false;
      const attempts = userAttempts(userId);
      for (const [attemptId, attempt] of attempts) {
        if (attempt.entryId === entryId) attempts.delete(attemptId);
      }
      return true;
    },

    async insertAttempt(userId: string, attempt: PersonalAttempt): Promise<boolean> {
      if (ownedEntry(userId, attempt.entryId) === null) return false;
      const attempts = userAttempts(userId);
      for (const existing of attempts.values()) {
        if (existing.entryId === attempt.entryId) return false;
      }
      attempts.set(attempt.id, copyAttempt(attempt));
      return true;
    },

    async findAttempt(userId: string, attemptId: string): Promise<PersonalAttempt | null> {
      const attempt = userAttempts(userId).get(attemptId);
      if (attempt === undefined || ownedEntry(userId, attempt.entryId) === null) return null;
      return copyAttempt(attempt);
    },

    async findAttemptForEntry(
      userId: string,
      entryId: string,
    ): Promise<PersonalAttempt | null> {
      if (ownedEntry(userId, entryId) === null) return null;
      for (const attempt of userAttempts(userId).values()) {
        if (attempt.entryId === entryId) return copyAttempt(attempt);
      }
      return null;
    },

    async updateFeedback(
      userId: string,
      attemptId: string,
      feedback: RecordedFeedback,
      feedbackRecordedAt: string,
    ): Promise<PersonalAttempt | null> {
      const attempt = await this.findAttempt(userId, attemptId);
      if (attempt === null || attempt.feedback !== null) return null;
      const updated = copyAttempt({ ...attempt, feedback, feedbackRecordedAt });
      const attempts = userAttempts(userId);
      const source = guestAttempts.get(attempts.get(attemptId)!);
      if (source) guestAttempts.set(updated, source);
      attempts.set(attemptId, updated);
      return updated;
    },

    async deleteAttempt(userId: string, attemptId: string): Promise<boolean> {
      return userAttempts(userId).delete(attemptId);
    },
  };
}
