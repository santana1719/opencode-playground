import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInMemoryDemoEntriesRepository } from '../repositories/demo-entries.ts';
import type { DemoEntriesRepository } from '../repositories/demo-entries.ts';
import { app, createApp } from '../server.ts';
import type { DemoDataEntry } from '../types/demo-entries.ts';

afterEach(() => {
  vi.unstubAllEnvs();
});

const demoEntries: DemoDataEntry[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    taskDescription: 'Finish the report',
    procrastinationReason: 'fear_of_failure',
    recordedAt: '2026-11-25T00:00:00.000Z',
    ownerId: 'public_demo',
    strategyAttempt: {
      id: '22222222-2222-4222-8222-222222222222',
      entryId: '11111111-1111-4111-8111-111111111111',
      strategyCode: 'write_imperfect_first_draft',
      feedback: 'partially_helped',
      feedbackRecordedAt: '2026-11-26T00:00:00.000Z',
    },
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    taskDescription: 'Read chapter three',
    procrastinationReason: 'feeling_overwhelmed',
    recordedAt: '2026-11-24T00:00:00.000Z',
    ownerId: 'public_demo',
    strategyAttempt: null,
  },
];

describe('GET /api/demo/entries', () => {
  it('returns the exact Demo Data shape with an explicit null strategyAttempt', async () => {
    const testApp = createApp(createInMemoryDemoEntriesRepository(demoEntries));

    const response = await request(testApp).get('/api/demo/entries');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ entries: demoEntries });
    expect(Object.keys(response.body.entries[0]).sort()).toEqual([
      'id',
      'ownerId',
      'procrastinationReason',
      'recordedAt',
      'strategyAttempt',
      'taskDescription',
    ]);
    expect(response.body.entries[0]).not.toHaveProperty('seedKey');
    expect(response.body.entries[1].strategyAttempt).toBeNull();
  });

  it('returns an empty entries array when there is no Demo Data', async () => {
    const testApp = createApp(createInMemoryDemoEntriesRepository([]));

    const response = await request(testApp).get('/api/demo/entries');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ entries: [] });
  });

  it('returns the exact failure body without leaking the repository error', async () => {
    const failingRepository: DemoEntriesRepository = {
      async findAll() {
        throw new Error('connection refused for secret-database-host');
      },
    };
    const testApp = createApp(failingRepository);

    const response = await request(testApp).get('/api/demo/entries');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'DEMO_DATA_UNAVAILABLE',
        message: 'Could not load Demo Data.',
      },
    });
    expect(response.text).not.toContain('secret-database-host');
    expect(response.text).not.toContain('connection refused');
  });

  it('returns the exact failure body from the exported app when DATABASE_URL is unavailable', async () => {
    vi.stubEnv('DATABASE_URL', '');

    const response = await request(app).get('/api/demo/entries');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'DEMO_DATA_UNAVAILABLE',
        message: 'Could not load Demo Data.',
      },
    });
    expect(response.text).not.toContain('DATABASE_URL');
    expect(response.text).not.toContain('not set');
  });
});

describe('GET /api/demo/entries — Demo Data Explorer', () => {
  function explorerEntry(
    suffix: string,
    taskDescription: string,
    procrastinationReason: DemoDataEntry['procrastinationReason'],
    recordedAt: string,
  ): DemoDataEntry {
    return {
      id: `00000000-0000-4000-8000-${suffix.padStart(12, '0')}`,
      taskDescription,
      procrastinationReason,
      recordedAt,
      ownerId: 'public_demo',
      strategyAttempt: null,
    };
  }

  const explorerEntries: DemoDataEntry[] = [
    explorerEntry('1', 'Start studying for a mathematics exam', 'feeling_overwhelmed', '2026-10-26T00:00:00.000Z'),
    explorerEntry('2', 'Send an important email to my teacher', 'fear_of_failure', '2026-10-28T00:00:00.000Z'),
    explorerEntry('11', 'Start a new web development project', 'not_knowing_where_to_start', '2026-11-18T00:00:00.000Z'),
    explorerEntry('14', 'Plan the first steps of a personal project', 'not_knowing_where_to_start', '2026-11-24T00:00:00.000Z'),
  ];
  const testApp = createApp(createInMemoryDemoEntriesRepository(explorerEntries));
  const ids = (response: { body: { entries: DemoDataEntry[] } }) =>
    response.body.entries.map((item) => item.id);

  it('preserves the no-query response shape and default order', async () => {
    const response = await request(testApp).get('/api/demo/entries');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ entries: [explorerEntries[3], explorerEntries[2], explorerEntries[1], explorerEntries[0]] });
    expect(Object.keys(response.body.entries[0]).sort()).toEqual([
      'id',
      'ownerId',
      'procrastinationReason',
      'recordedAt',
      'strategyAttempt',
      'taskDescription',
    ]);
    expect(response.body.entries[0]).not.toHaveProperty('seedKey');
  });

  it('searches English and Ukrainian Task Descriptions case-insensitively', async () => {
    expect(ids(await request(testApp).get('/api/demo/entries?q=EXAM'))).toEqual([explorerEntries[0].id]);
    expect(ids(await request(testApp).get('/api/demo/entries?q=%D1%96%D1%81%D0%BF%D0%B8%D1%82%D1%83'))).toEqual([
      explorerEntries[0].id,
    ]);
  });

  it('filters by Reason Code and combines search, filter and oldest sort', async () => {
    expect(ids(await request(testApp).get('/api/demo/entries?reason=fear_of_failure'))).toEqual([
      explorerEntries[1].id,
    ]);
    const combined = await request(testApp).get(
      '/api/demo/entries?q=start&reason=not_knowing_where_to_start&sort=oldest',
    );
    expect(ids(combined)).toEqual([explorerEntries[2].id]);
  });

  it('sorts newest, oldest and locale-aware title_az deterministically', async () => {
    expect(ids(await request(testApp).get('/api/demo/entries?sort=newest'))).toEqual([
      explorerEntries[3].id,
      explorerEntries[2].id,
      explorerEntries[1].id,
      explorerEntries[0].id,
    ]);
    expect(ids(await request(testApp).get('/api/demo/entries?sort=oldest'))).toEqual([
      explorerEntries[0].id,
      explorerEntries[1].id,
      explorerEntries[2].id,
      explorerEntries[3].id,
    ]);
    expect(ids(await request(testApp).get('/api/demo/entries?sort=title_az&locale=ua'))).toEqual([
      explorerEntries[1].id,
      explorerEntries[2].id,
      explorerEntries[0].id,
      explorerEntries[3].id,
    ]);
    expect(ids(await request(testApp).get('/api/demo/entries?sort=title_az&locale=en'))).toEqual([
      explorerEntries[3].id,
      explorerEntries[1].id,
      explorerEntries[2].id,
      explorerEntries[0].id,
    ]);
  });

  it('ignores unknown parameter names', async () => {
    expect(ids(await request(testApp).get('/api/demo/entries?page=2&unknown=personal'))).toEqual([
      explorerEntries[3].id,
      explorerEntries[2].id,
      explorerEntries[1].id,
      explorerEntries[0].id,
    ]);
  });

  it.each([
    'reason=unknown_reason',
    'sort=random',
    'locale=pl',
    'reason=',
    'q=a&q=b',
    'sort=newest&sort=oldest',
  ])('returns the exact 400 body for an invalid query (%s)', async (query) => {
    const response = await request(testApp).get(`/api/demo/entries?${query}`);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'INVALID_DEMO_DATA_QUERY',
        message: 'Invalid Demo Data query.',
      },
    });
  });
});
