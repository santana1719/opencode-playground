import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { MAX_GUEST_IMPORT_RECORDS_PER_TYPE, validateGuestImport } from './personal-validation.ts';
import { createInMemoryPersonalDataRepository, createPgPersonalDataRepository } from './repositories/personal-entries.ts';
import { createApp } from './server.ts';
import type { PersonalDataRepository } from './types/personal-entries.ts';

const origin = 'http://localhost:5173';
const timestamp = '2026-12-01T10:00:00.000Z';
const entry = {
  id: randomUUID(), ownerId: 'public_demo', taskDescription: 'Read the chapter',
  procrastinationReason: 'tiredness', recordedAt: timestamp,
};
const attempt = {
  id: randomUUID(), entryId: entry.id, strategyCode: 'take_short_restorative_break',
  feedback: 'helped', feedbackRecordedAt: timestamp,
};
const batch = { entries: [entry], attempts: [attempt] };

function post(repository: PersonalDataRepository, userId: string | null, payload: object, from = origin) {
  const app = createApp({
    personalRepository: repository,
    trustedOrigins: [origin],
    sessionReader: { async getSession() { return userId ? { user: { id: userId } } : null; } },
  });
  return request(app).post('/api/personal/import').set('Origin', from).send(payload);
}

describe('guest import', () => {
  it('requires a session and trusted origin', async () => {
    const repository = createInMemoryPersonalDataRepository();
    await post(repository, null, batch).expect('Cache-Control', 'no-store').expect(401);
    await post(repository, 'alice', batch, 'http://other.example').expect('Cache-Control', 'no-store').expect(403);
    expect(await repository.findAll('alice')).toEqual({ entries: [], attempts: [] });
  });

  it.each(['entries', 'attempts'] as const)('rejects too many %s before calling the repository', async key => {
    const repository = createInMemoryPersonalDataRepository();
    const write = vi.spyOn(repository, 'importGuestData');
    await post(repository, 'alice', {
      ...batch, [key]: Array.from({ length: MAX_GUEST_IMPORT_RECORDS_PER_TYPE + 1 }, () => ({})),
    }).expect('Cache-Control', 'no-store').expect(413, {
      error: { code: 'IMPORT_BATCH_TOO_LARGE', message: 'Import at most 100 entries and 100 attempts per request.' },
    });
    expect(write).not.toHaveBeenCalled();
  });

  it('limits repeat imports by session user and allows retries after the window', async () => {
    const repository = createInMemoryPersonalDataRepository();
    const write = vi.spyOn(repository, 'importGuestData');
    const app = createApp({
      personalRepository: repository,
      trustedOrigins: [origin],
      sessionReader: { async getSession(headers) { return { user: { id: headers.get('x-test-user')! } }; } },
    });
    const send = (user: string) => request(app).post('/api/personal/import')
      .set('Origin', origin).set('x-test-user', user).send(batch);
    const now = vi.spyOn(Date, 'now').mockReturnValue(100_000);
    const imported = { entries: { imported: 1, skipped: 0 }, attempts: { imported: 1, skipped: 0 } };
    const skipped = { entries: { imported: 0, skipped: 1 }, attempts: { imported: 0, skipped: 1 } };
    try {
      await send('alice').expect('Cache-Control', 'no-store').expect(200, imported);
      for (let index = 0; index < 4; index++) await send('alice').expect(200, skipped);
      await send('alice').expect('Cache-Control', 'no-store').expect('Retry-After', '60').expect(429, {
        error: { code: 'IMPORT_RATE_LIMITED', message: 'Too many guest import requests. Try again later.' },
      });
      expect(write).toHaveBeenCalledTimes(5);
      await send('bob').expect(200, imported);
      now.mockReturnValue(160_000);
      await send('alice').expect(200, skipped);
    } finally {
      now.mockRestore();
    }
  });

  it('preserves feedback and timestamps, ignores ownership fields, and deduplicates per user', async () => {
    const repository = createInMemoryPersonalDataRepository();
    const payload = { ...batch, userId: 'bob', entries: [{ ...entry, ownerId: 'bob' }] };
    const imported = { entries: { imported: 1, skipped: 0 }, attempts: { imported: 1, skipped: 0 } };
    await post(repository, 'alice', payload).expect(200, imported);
    await post(repository, 'alice', payload).expect(200, {
      entries: { imported: 0, skipped: 1 }, attempts: { imported: 0, skipped: 1 },
    });
    expect(await repository.findAll('bob')).toEqual({ entries: [], attempts: [] });
    await post(repository, 'bob', batch).expect(200, imported);
    const alice = await repository.findAll('alice');
    const bob = await repository.findAll('bob');
    expect(alice.entries[0]).toMatchObject({ ownerId: 'alice', recordedAt: timestamp });
    expect(alice.attempts[0]).toMatchObject({ entryId: alice.entries[0].id, feedback: 'helped', feedbackRecordedAt: timestamp });
    expect(alice.entries[0].id).not.toBe(entry.id);
    expect(bob.entries[0].id).not.toBe(alice.entries[0].id);
    expect(bob.attempts[0].id).not.toBe(alice.attempts[0].id);
    await post(repository, 'bob', {
      entries: [{ ...entry, id: randomUUID() }], attempts: [{ ...attempt, entryId: alice.entries[0].id }],
    }).expect(400);
    expect(await repository.findAll('bob')).toEqual(bob);
  });

  it.each([
    { ...batch, entries: [entry, { ...entry, id: entry.id.toUpperCase() }] },
    { ...batch, entries: [{ ...entry, recordedAt: '2026-02-30T10:00:00.000Z' }] },
    { ...batch, attempts: [{ ...attempt, strategyCode: 'commit_to_two_minutes' }] },
    { ...batch, attempts: [{ ...attempt, feedbackRecordedAt: null }] },
    { ...batch, attempts: [attempt, { ...attempt, id: randomUUID() }] },
  ])('rejects an invalid batch without writes', async payload => {
    const repository = createInMemoryPersonalDataRepository();
    await post(repository, 'alice', payload).expect(400);
    expect(await repository.findAll('alice')).toEqual({ entries: [], attempts: [] });
  });

  it('does not persist staged entries when a guest attempt is moved to another parent', async () => {
    const repository = createInMemoryPersonalDataRepository();
    await post(repository, 'alice', batch).expect(200);
    const before = await repository.findAll('alice');
    const otherId = randomUUID();
    await post(repository, 'alice', {
      entries: [{ ...entry, id: otherId }], attempts: [{ ...attempt, entryId: otherId }],
    }).expect(400);
    expect(await repository.findAll('alice')).toEqual(before);
  });

  it.each([false, true])('uses one PostgreSQL client and rolls back on failure (%s)', async fail => {
    const failure = new Error('attempt write failed');
    const accountEntryId = randomUUID();
    const query = vi.fn(async (sql: string) => {
      if (sql.includes('SELECT id,')) return { rows: [{ id: accountEntryId, procrastination_reason: 'tiredness' }] };
      if (sql.includes('SELECT entry_id')) return { rows: [] };
      if (fail && sql.includes('INSERT INTO personal_strategy_attempts')) throw failure;
      return { rowCount: 1 };
    });
    const release = vi.fn();
    const connect = vi.fn(async () => ({ query, release }));
    const repository = createPgPersonalDataRepository(() => ({ connect }) as unknown as Pool);
    const result = repository.importGuestData('alice', validateGuestImport(batch));
    if (fail) await expect(result).rejects.toBe(failure);
    else await expect(result).resolves.toMatchObject({ attempts: { imported: 1 } });
    expect(connect).toHaveBeenCalledOnce();
    expect(query.mock.calls.map(([sql]) => sql.trim().split(/\s+/).slice(0, 2).join(' '))).toEqual([
      'BEGIN', 'INSERT INTO', 'SELECT id,', 'SELECT entry_id', 'INSERT INTO', fail ? 'ROLLBACK' : 'COMMIT',
    ]);
    expect(release).toHaveBeenCalledExactlyOnceWith(false);
  });
});
