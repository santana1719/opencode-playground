import request from 'supertest';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { describe, expect, it, vi } from 'vitest';
import { createTestAuthDatabase } from './auth.ts';
import { createAuth } from './auth-config.ts';
import type { AuthEmailSender } from './email.ts';
import { createInMemoryDemoEntriesRepository } from './repositories/demo-entries.ts';
import { createApp } from './server.ts';

const BASE_URL = 'http://localhost:3001';
const TEST_SECRET = 'unstuck-test-secret-not-for-production-00000001';
const PASSWORD = 'password123';

function createTestAuth(options: {
  rateLimitEnabled?: boolean;
  emailSender?: AuthEmailSender;
} = {}) {
  const database = createTestAuthDatabase();
  const auth = createAuth({
    database: memoryAdapter(database, {}),
    secret: TEST_SECRET,
    baseURL: BASE_URL,
    emailSender: options.emailSender ?? {
      async sendVerificationEmail() {},
      async sendResetPassword() {},
      async sendDeleteAccountVerification() {},
    },
    rateLimitEnabled: options.rateLimitEnabled ?? false,
    secureCookies: false,
  });
  return { auth, database };
}

function createVerificationTokenSender() {
  let token = '';
  const sender: AuthEmailSender = {
    sendVerificationEmail: vi.fn(async ({ token: value }) => {
      token = value;
    }),
    sendResetPassword: vi.fn(async () => {}),
    sendDeleteAccountVerification: vi.fn(async () => {}),
  };

  return { sender, getToken: () => token };
}

describe('Better Auth Express integration', () => {
  it('mounts /api/auth without breaking Demo Data', async () => {
    const { auth } = createTestAuth();
    const testApp = createApp({
      demoRepository: createInMemoryDemoEntriesRepository([]),
      auth,
    });

    const authHealth = await request(testApp).get('/api/auth/ok');
    const demoData = await request(testApp).get('/api/demo/entries');

    expect(authHealth.status).toBe(200);
    expect(authHealth.body).toEqual({ ok: true });
    expect(demoData.status).toBe(200);
    expect(demoData.body).toEqual({ entries: [] });
  });

  it('enforces mandatory email verification before creating a session', async () => {
    const capture = createVerificationTokenSender();
    const { auth } = createTestAuth({ emailSender: capture.sender });
    const testApp = createApp({
      demoRepository: createInMemoryDemoEntriesRepository([]),
      auth,
    });
    const email = 'user@example.com';
    const credentials = { email, password: PASSWORD };

    const signUp = await request(testApp)
      .post('/api/auth/sign-up/email')
      .set('Origin', BASE_URL)
      .send({ name: 'Test User', ...credentials });

    expect(signUp.status).toBe(200);
    expect(signUp.body).toMatchObject({
      token: null,
      user: { email, emailVerified: false },
    });
    expect(signUp.headers['set-cookie']).toBeUndefined();

    const blockedSignIn = await request(testApp)
      .post('/api/auth/sign-in/email')
      .set('Origin', BASE_URL)
      .send(credentials);

    expect(blockedSignIn.status).toBe(403);
    expect(blockedSignIn.body).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });

    await vi.waitFor(() => expect(capture.getToken()).not.toBe(''));
    const verification = await request(testApp)
      .get(`/api/auth/verify-email?token=${encodeURIComponent(capture.getToken())}`)
      .set('Origin', BASE_URL);

    expect(verification.status).toBe(200);
    expect(verification.body).toEqual({ status: true, user: null });

    const signIn = await request(testApp)
      .post('/api/auth/sign-in/email')
      .set('Origin', BASE_URL)
      .send(credentials);

    expect(signIn.status).toBe(200);
    expect(signIn.body.token).toEqual(expect.any(String));
    const cookies = signIn.headers['set-cookie'];
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toMatch(/^better-auth\.session_token=/);
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('SameSite=Lax');
    expect(cookies[0]).toContain('Max-Age=604800');
    expect(cookies[0]).not.toContain('Secure');

    const session = await request(testApp)
      .get('/api/auth/get-session')
      .set('Origin', BASE_URL)
      .set('Cookie', cookies[0]);

    expect(session.status).toBe(200);
    expect(session.body).toMatchObject({
      user: { email },
      session: { token: signIn.body.token },
    });
  });

  it('restricts trusted origins to the configured base URL', () => {
    const { auth } = createTestAuth();

    expect(auth.options.trustedOrigins).toEqual([BASE_URL]);
  });

  it('limits repeated sign-in attempts through database-backed rate limiting', async () => {
    const { auth } = createTestAuth({ rateLimitEnabled: true });
    const testApp = createApp({
      demoRepository: createInMemoryDemoEntriesRepository([]),
      auth,
    });
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const statuses: number[] = [];
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const response = await request(testApp)
          .post('/api/auth/sign-in/email')
          .set('Origin', BASE_URL)
          .send({ email: 'missing@example.com', password: PASSWORD });
        statuses.push(response.status);
      }

      expect(statuses).toEqual([401, 401, 401, 429]);
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('mounts Better Auth before express.json and overwrites the client IP header', async () => {
    const seen: Array<{ body: string; ipHeader: string | null }> = [];
    const fakeAuth = async (incoming: Request): Promise<Response> => {
      seen.push({
        body: await incoming.text(),
        ipHeader: incoming.headers.get('x-client-ip'),
      });
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };
    const testApp = createApp({
      demoRepository: createInMemoryDemoEntriesRepository([]),
      auth: fakeAuth,
    });
    const credentials = { email: 'user@example.com', password: PASSWORD };

    const response = await request(testApp)
      .post('/api/auth/sign-in/email')
      .set('Origin', BASE_URL)
      .set('X-Forwarded-For', '203.0.113.7')
      .set('x-client-ip', '198.51.100.99')
      .send(credentials);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
    expect(seen).toHaveLength(1);
    expect(seen[0].body).toBe(JSON.stringify(credentials));
    expect(seen[0].ipHeader).toBe('203.0.113.7');
  });
});
