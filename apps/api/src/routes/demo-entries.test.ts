import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { DemoEntriesRepository, ProcrastinationEntry } from '../types/demo-entries.ts';
import { createDemoEntriesRouter, handleDemoDataError } from './demo-entries.ts';

function createTestApp(repository: DemoEntriesRepository) {
  const testApp = express();
  testApp.use('/api/demo/entries', createDemoEntriesRouter(repository));
  testApp.use(handleDemoDataError);
  return testApp;
}

const entry: ProcrastinationEntry = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  taskDescription: 'Start studying for a mathematics exam',
  procrastinationReason: 'feeling_overwhelmed',
  recordedAt: '2026-10-26T00:00:00.000Z',
  ownerId: 'public_demo',
  strategyAttempt: {
    id: '7c9eb667-6a29-4f5a-ac0d-2c1b7c2cbd21',
    entryId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    strategyCode: 'break_into_five_minute_step',
    feedback: 'helped',
    feedbackRecordedAt: '2026-10-26T00:00:00.000Z',
  },
};

describe('GET /api/demo/entries', () => {
  it('returns the repository entries as JSON', async () => {
    const list = vi.fn<DemoEntriesRepository['list']>().mockResolvedValue([entry]);

    const response = await request(createTestApp({ list })).get('/api/demo/entries');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ entries: [entry] });
    expect(list).toHaveBeenCalledOnce();
  });

  it('returns the exact Demo Data failure response when the repository fails', async () => {
    const list = vi.fn<DemoEntriesRepository['list']>().mockRejectedValue(new Error('database down'));

    const response = await request(createTestApp({ list })).get('/api/demo/entries');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'DEMO_DATA_UNAVAILABLE', message: 'Could not load Demo Data.' },
    });
  });
});
