import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createInMemoryDemoEntriesRepository } from './repositories/demo-entries.ts';
import { createInMemoryPersonalDataRepository } from './repositories/personal-entries.ts';
import type {
  PersonalAttempt,
  PersonalDataRepository,
  PersonalEntry,
} from './types/personal-entries.ts';
import { createApp } from './server.ts';

const ORIGIN = 'https://unstuck-app.online';
const ENTRY_BODY = {
  taskDescription: '  Finish the report  ',
  procrastinationReason: 'fear_of_failure',
};

function createTestApp(
  userId: string | null,
  repository: PersonalDataRepository = createInMemoryPersonalDataRepository(),
) {
  const testApp = createApp({
    demoRepository: createInMemoryDemoEntriesRepository([]),
    personalRepository: repository,
    sessionReader: {
      async getSession() {
        return userId === null ? null : { user: { id: userId } };
      },
    },
    trustedOrigins: [ORIGIN],
  });
  return { testApp, repository };
}

function entryOf(body: unknown): PersonalEntry {
  return (body as { entry: PersonalEntry }).entry;
}

function attemptOf(body: unknown): PersonalAttempt {
  return (body as { attempt: PersonalAttempt }).attempt;
}

async function createEntry(
  testApp: ReturnType<typeof createTestApp>['testApp'],
  body: Record<string, unknown> = ENTRY_BODY,
) {
  const response = await request(testApp)
    .post('/api/personal/entries')
    .set('Origin', ORIGIN)
    .send(body);
  expect(response.status).toBe(201);
  return entryOf(response.body);
}

describe('authenticated personal-data routes', () => {
  it('disables caching for personal reads, unknown paths and JSON parser errors', async () => {
    const { testApp } = createTestApp('user_a');
    await request(testApp).get('/api/personal/entries').expect('Cache-Control', 'no-store').expect(200);
    await request(testApp).get('/api/personal/missing').expect('Cache-Control', 'no-store').expect(404);
    await request(testApp).post('/api/personal/import').set('Origin', ORIGIN)
      .type('json').send('{').expect('Cache-Control', 'no-store').expect(400);
    await request(testApp).post('/api/personal/import').set('Origin', ORIGIN)
      .send({ entries: ['a'.repeat(105_000)], attempts: [] })
      .expect('Cache-Control', 'no-store').expect(413);
  });
  it('requires a Better Auth session', async () => {
    const { testApp } = createTestApp(null);

    const list = await request(testApp).get('/api/personal/entries');
    expect(list.status).toBe(401);
    expect(list.body).toEqual({
      error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' },
    });

    const create = await request(testApp)
      .post('/api/personal/entries')
      .set('Origin', ORIGIN)
      .send(ENTRY_BODY);
    expect(create.status).toBe(401);
  });

  it('creates, reads, updates and deletes an entry for the session user', async () => {
    const { testApp } = createTestApp('user_a');

    const entry = await createEntry(testApp);
    expect(entry.taskDescription).toBe('Finish the report');
    expect(entry.procrastinationReason).toBe('fear_of_failure');
    expect(entry.ownerId).toBe('user_a');
    expect(new Date(entry.recordedAt).toISOString()).toBe(entry.recordedAt);

    const list = await request(testApp).get('/api/personal/entries');
    expect(list.status).toBe(200);
    expect(list.body).toEqual({ entries: [entry], attempts: [] });

    const single = await request(testApp).get(`/api/personal/entries/${entry.id}`);
    expect(single.status).toBe(200);
    expect(single.body).toEqual({ entry, strategyAttempt: null });

    const patched = await request(testApp)
      .patch(`/api/personal/entries/${entry.id}`)
      .set('Origin', ORIGIN)
      .send({ taskDescription: '  Write the summary ' });
    expect(patched.status).toBe(200);
    expect(entryOf(patched.body)).toMatchObject({
      id: entry.id,
      taskDescription: 'Write the summary',
      procrastinationReason: 'fear_of_failure',
    });

    const deleted = await request(testApp)
      .delete(`/api/personal/entries/${entry.id}`)
      .set('Origin', ORIGIN);
    expect(deleted.status).toBe(204);

    const afterDelete = await request(testApp).get(`/api/personal/entries/${entry.id}`);
    expect(afterDelete.status).toBe(404);
  });

  it('creates one mapped Strategy Attempt and records feedback once', async () => {
    const { testApp } = createTestApp('user_a');
    const entry = await createEntry(testApp);

    const created = await request(testApp)
      .post(`/api/personal/entries/${entry.id}/attempts`)
      .set('Origin', ORIGIN)
      .send({});
    expect(created.status).toBe(201);
    const attempt = attemptOf(created.body);
    expect(attempt).toMatchObject({
      entryId: entry.id,
      strategyCode: 'write_imperfect_first_draft',
      feedback: null,
      feedbackRecordedAt: null,
    });

    const duplicate = await request(testApp)
      .post(`/api/personal/entries/${entry.id}/attempts`)
      .set('Origin', ORIGIN)
      .send({});
    expect(duplicate.status).toBe(409);

    const read = await request(testApp).get(`/api/personal/attempts/${attempt.id}`);
    expect(read.status).toBe(200);
    expect(read.body).toEqual({ attempt });

    const missingFeedback = await request(testApp)
      .patch(`/api/personal/attempts/${attempt.id}/feedback`)
      .set('Origin', ORIGIN)
      .send({});
    expect(missingFeedback.status).toBe(400);
    expect(missingFeedback.body.error.message).toBe('Choose whether the strategy helped.');

    const saved = await request(testApp)
      .patch(`/api/personal/attempts/${attempt.id}/feedback`)
      .set('Origin', ORIGIN)
      .send({ feedback: 'helped' });
    expect(saved.status).toBe(200);
    expect(attemptOf(saved.body)).toMatchObject({ feedback: 'helped' });
    expect(new Date(attemptOf(saved.body).feedbackRecordedAt ?? '').toISOString()).toBe(
      attemptOf(saved.body).feedbackRecordedAt,
    );

    const patch = (body: object) => request(testApp).patch(`/api/personal/entries/${entry.id}`)
      .set('Origin', ORIGIN).send(body);
    await patch({ procrastinationReason: 'tiredness', taskDescription: 'Do not save this' }).expect(409, {
      error: { code: 'CONFLICT', message: 'The procrastination reason cannot be changed after entry creation.' },
    });
    await patch({ procrastinationReason: entry.procrastinationReason }).expect(200, { entry });
    await patch({ procrastinationReason: entry.procrastinationReason, taskDescription: 'Updated description' })
      .expect(200, { entry: { ...entry, taskDescription: 'Updated description' } });
    await request(testApp).get(`/api/personal/attempts/${attempt.id}`).expect(200, saved.body);

    const secondFeedback = await request(testApp)
      .patch(`/api/personal/attempts/${attempt.id}/feedback`)
      .set('Origin', ORIGIN)
      .send({ feedback: 'not_helped' });
    expect(secondFeedback.status).toBe(409);

    const deleted = await request(testApp)
      .delete(`/api/personal/attempts/${attempt.id}`)
      .set('Origin', ORIGIN);
    expect(deleted.status).toBe(204);
    expect((await request(testApp).get(`/api/personal/attempts/${attempt.id}`)).status).toBe(404);
  });

  it('validates request bodies, ids and catalog values', async () => {
    const { testApp } = createTestApp('user_a');

    const emptyDescription = await request(testApp)
      .post('/api/personal/entries')
      .set('Origin', ORIGIN)
      .send({ taskDescription: '   ', procrastinationReason: 'fear_of_failure' });
    expect(emptyDescription.status).toBe(400);
    expect(emptyDescription.body.error.message).toBe('Enter a task description.');

    const longDescription = await request(testApp)
      .post('/api/personal/entries')
      .set('Origin', ORIGIN)
      .send({ taskDescription: 'x'.repeat(501), procrastinationReason: 'fear_of_failure' });
    expect(longDescription.status).toBe(400);
    expect(longDescription.body.error.message).toBe(
      'Task description must be 500 characters or fewer.',
    );

    const badReason = await request(testApp)
      .post('/api/personal/entries')
      .set('Origin', ORIGIN)
      .send({ taskDescription: 'Task', procrastinationReason: 'unknown_reason' });
    expect(badReason.status).toBe(400);
    expect(badReason.body.error.message).toBe('Choose a procrastination reason.');

    const badId = await request(testApp).get('/api/personal/entries/not-a-uuid');
    expect(badId.status).toBe(400);

    const entry = await createEntry(testApp);
    const emptyPatch = await request(testApp)
      .patch(`/api/personal/entries/${entry.id}`)
      .set('Origin', ORIGIN)
      .send({});
    expect(emptyPatch.status).toBe(400);

    const badFeedback = await request(testApp)
      .post(`/api/personal/entries/${entry.id}/attempts`)
      .set('Origin', ORIGIN)
      .send({});
    const attempt = attemptOf(badFeedback.body);
    const invalidFeedback = await request(testApp)
      .patch(`/api/personal/attempts/${attempt.id}/feedback`)
      .set('Origin', ORIGIN)
      .send({ feedback: 'maybe' });
    expect(invalidFeedback.status).toBe(400);
    expect(invalidFeedback.body.error.message).toBe('Choose whether the strategy helped.');
  });

  it('rejects untrusted origins on every state-changing route', async () => {
    const { testApp } = createTestApp('user_a');
    const entry = await createEntry(testApp);
    const attemptResponse = await request(testApp)
      .post(`/api/personal/entries/${entry.id}/attempts`)
      .set('Origin', ORIGIN)
      .send({});
    const attempt = attemptOf(attemptResponse.body);

    const stateChangingRequests = [
      request(testApp).post('/api/personal/entries').send(ENTRY_BODY),
      request(testApp)
        .patch(`/api/personal/entries/${entry.id}`)
        .send({ taskDescription: 'Changed' }),
      request(testApp).delete(`/api/personal/entries/${entry.id}`),
      request(testApp).post(`/api/personal/entries/${entry.id}/attempts`).send({}),
      request(testApp)
        .patch(`/api/personal/attempts/${attempt.id}/feedback`)
        .send({ feedback: 'helped' }),
      request(testApp).delete(`/api/personal/attempts/${attempt.id}`),
    ];

    for (const call of stateChangingRequests) {
      const missingOrigin = await call;
      expect(missingOrigin.status).toBe(403);
      expect(missingOrigin.body.error.code).toBe('INVALID_ORIGIN');
    }

    const evilOrigin = await request(testApp)
      .post('/api/personal/entries')
      .set('Origin', 'https://evil.example')
      .send(ENTRY_BODY);
    expect(evilOrigin.status).toBe(403);
    expect(evilOrigin.body.error.code).toBe('INVALID_ORIGIN');

    const safeRead = await request(testApp)
      .get('/api/personal/entries')
      .set('Origin', 'https://evil.example');
    expect(safeRead.status).toBe(200);
  });

  it('isolates entries and attempts between account ids', async () => {
    const repository = createInMemoryPersonalDataRepository();
    const appA = createTestApp('user_a', repository).testApp;
    const appB = createTestApp('user_b', repository).testApp;

    const entryA = await createEntry(appA);
    const attemptResponse = await request(appA)
      .post(`/api/personal/entries/${entryA.id}/attempts`)
      .set('Origin', ORIGIN)
      .send({});
    const attemptA = attemptOf(attemptResponse.body);

    const listB = await request(appB).get('/api/personal/entries');
    expect(listB.body).toEqual({ entries: [], attempts: [] });

    const blockedRead = await request(appB).get(`/api/personal/entries/${entryA.id}`);
    const blockedPatch = await request(appB)
      .patch(`/api/personal/entries/${entryA.id}`)
      .set('Origin', ORIGIN)
      .send({ taskDescription: 'Stolen' });
    const blockedDelete = await request(appB)
      .delete(`/api/personal/entries/${entryA.id}`)
      .set('Origin', ORIGIN);
    const blockedAttempt = await request(appB)
      .post(`/api/personal/entries/${entryA.id}/attempts`)
      .set('Origin', ORIGIN)
      .send({});
    const blockedAttemptRead = await request(appB).get(`/api/personal/attempts/${attemptA.id}`);
    const blockedFeedback = await request(appB)
      .patch(`/api/personal/attempts/${attemptA.id}/feedback`)
      .set('Origin', ORIGIN)
      .send({ feedback: 'helped' });
    const blockedAttemptDelete = await request(appB)
      .delete(`/api/personal/attempts/${attemptA.id}`)
      .set('Origin', ORIGIN);

    for (const response of [
      blockedRead,
      blockedPatch,
      blockedDelete,
      blockedAttempt,
      blockedAttemptRead,
      blockedFeedback,
      blockedAttemptDelete,
    ]) {
      expect(response.status).toBe(404);
    }

    const listA = await request(appA).get('/api/personal/entries');
    expect(listA.body).toEqual({ entries: [entryA], attempts: [attemptA] });
  });
});
