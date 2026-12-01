import request from 'supertest';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { describe, expect, it, vi } from 'vitest';
import { createTestAuthDatabase } from './auth.ts';
import { createAuth } from './auth-config.ts';
import type { AuthEmailSender } from './email.ts';
import { createInMemoryDemoEntriesRepository } from './repositories/demo-entries.ts';
import { createInMemoryPersonalDataRepository } from './repositories/personal-entries.ts';
import { createApp } from './server.ts';

const BASE_URL = 'http://localhost:3001';
const SECRET = 'unstuck-test-secret-not-for-production-00000001';
const PASSWORD = 'password123';

interface VerifiedUser {
  id: string;
  cookie: string;
}

function createTestAuth(tokens: Map<string, string>) {
  const emailSender: AuthEmailSender = {
    sendVerificationEmail: async ({ user, token }) => {
      tokens.set(user.email, token);
    },
    sendResetPassword: async () => {},
    sendDeleteAccountVerification: async () => {},
  };

  return createAuth({
    database: memoryAdapter(createTestAuthDatabase(), {}),
    secret: SECRET,
    baseURL: BASE_URL,
    emailSender,
    rateLimitEnabled: false,
    secureCookies: false,
  });
}

async function createVerifiedUser(
  testApp: ReturnType<typeof createApp>,
  tokens: Map<string, string>,
  email: string,
): Promise<VerifiedUser> {
  const signUp = await request(testApp)
    .post('/api/auth/sign-up/email')
    .set('Origin', BASE_URL)
    .send({ name: email.split('@')[0], email, password: PASSWORD });
  expect(signUp.status).toBe(200);

  await vi.waitFor(() => expect(tokens.get(email)).toBeTruthy());
  const verification = await request(testApp)
    .get(`/api/auth/verify-email?token=${encodeURIComponent(tokens.get(email) ?? '')}`)
    .set('Origin', BASE_URL);
  expect(verification.status).toBe(200);

  const signIn = await request(testApp)
    .post('/api/auth/sign-in/email')
    .set('Origin', BASE_URL)
    .send({ email, password: PASSWORD });
  expect(signIn.status).toBe(200);

  const cookies = signIn.headers['set-cookie'] as unknown as string[] | undefined;
  expect(cookies).toHaveLength(1);
  return {
    id: (signUp.body as { user: { id: string } }).user.id,
    cookie: cookies?.[0] ?? '',
  };
}

describe('personal data with real Better Auth sessions', () => {
  it('uses the verified session user and isolates account data', async () => {
    const tokens = new Map<string, string>();
    const auth = createTestAuth(tokens);
    const testApp = createApp({
      demoRepository: createInMemoryDemoEntriesRepository([]),
      personalRepository: createInMemoryPersonalDataRepository(),
      auth,
      trustedOrigins: [BASE_URL],
    });

    const alice = await createVerifiedUser(testApp, tokens, 'alice@example.com');
    const bob = await createVerifiedUser(testApp, tokens, 'bob@example.com');

    const unauthenticated = await request(testApp).get('/api/personal/entries');
    expect(unauthenticated.status).toBe(401);

    const created = await request(testApp)
      .post('/api/personal/entries')
      .set('Origin', BASE_URL)
      .set('Cookie', alice.cookie)
      .send({ taskDescription: 'Alice private task', procrastinationReason: 'tiredness' });
    expect(created.status).toBe(201);
    const entry = (created.body as { entry: { id: string; ownerId: string } }).entry;
    expect(entry.ownerId).toBe(alice.id);

    const aliceList = await request(testApp)
      .get('/api/personal/entries')
      .set('Cookie', alice.cookie);
    expect(aliceList.status).toBe(200);
    expect((aliceList.body as { entries: unknown[] }).entries).toHaveLength(1);

    const bobList = await request(testApp)
      .get('/api/personal/entries')
      .set('Cookie', bob.cookie);
    expect(bobList.status).toBe(200);
    expect(bobList.body).toEqual({ entries: [], attempts: [] });

    const bobRead = await request(testApp)
      .get(`/api/personal/entries/${entry.id}`)
      .set('Cookie', bob.cookie);
    expect(bobRead.status).toBe(404);

    const csrf = await request(testApp)
      .post('/api/personal/entries')
      .set('Origin', 'https://evil.example')
      .set('Cookie', alice.cookie)
      .send({ taskDescription: 'Cross-site task', procrastinationReason: 'tiredness' });
    expect(csrf.status).toBe(403);
    expect(csrf.body).toMatchObject({ error: { code: 'INVALID_ORIGIN' } });
  });
});
