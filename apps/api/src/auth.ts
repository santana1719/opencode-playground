// The Better Auth instance used by the Express service. Unit tests import
// createAuth from auth-config.ts with a memory adapter instead, so importing
// this module under Vitest never opens a Neon connection.

import { memoryAdapter } from 'better-auth/adapters/memory';
import { Pool } from 'pg';
import { createAuth } from './auth-config.ts';
import { createNoOpEmailSender, createResendEmailSender } from './email.ts';

const TEST_SECRET = 'unstuck-test-secret-not-for-production-00000001';
const TEST_BASE_URL = 'http://localhost:3001';

export interface AuthEnvironment {
  databaseUrl: string;
  secret: string;
  baseURL: string;
  resendApiKey: string;
  emailFrom: string;
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim();
  if (value === undefined || value === '') {
    throw new Error(`${name} is required for UNSTUCK authentication.`);
  }
  return value;
}

export function readAuthEnvironment(env: NodeJS.ProcessEnv = process.env): AuthEnvironment {
  const databaseUrl = required(env, 'DATABASE_URL');
  const secret = required(env, 'BETTER_AUTH_SECRET');
  const baseURL = required(env, 'BETTER_AUTH_URL');
  const resendApiKey = required(env, 'RESEND_API_KEY');
  const emailFrom = required(env, 'EMAIL_FROM');

  if (secret.length < 32) {
    throw new Error('BETTER_AUTH_SECRET must contain at least 32 characters.');
  }
  if (!/^https?:\/\//.test(baseURL)) {
    throw new Error('BETTER_AUTH_URL must be an absolute http(s) URL.');
  }
  if (env.NODE_ENV === 'production' && !baseURL.startsWith('https://')) {
    throw new Error('BETTER_AUTH_URL must use https in production.');
  }
  if (!emailFrom.includes('@')) {
    throw new Error('EMAIL_FROM must be a valid email address.');
  }

  return { databaseUrl, secret, baseURL, resendApiKey, emailFrom };
}

export function createPgAuthDatabase(connectionString: string): Pool {
  return new Pool({ connectionString });
}

export function createTestAuthDatabase() {
  return { user: [], session: [], account: [], verification: [], rateLimit: [] };
}

function createAuthFromEnvironment() {
  const env = readAuthEnvironment();
  return createAuth({
    database: createPgAuthDatabase(env.databaseUrl),
    secret: env.secret,
    baseURL: env.baseURL,
    emailSender: createResendEmailSender({
      apiKey: env.resendApiKey,
      from: env.emailFrom,
    }),
    rateLimitEnabled: true,
    secureCookies: env.baseURL.startsWith('https://'),
  });
}

function createAuthForTests() {
  // The memory adapter needs a table for every referenced model; an empty object
  // makes sign-up fail with "Model user not found".
  return createAuth({
    database: memoryAdapter(createTestAuthDatabase(), {}),
    secret: TEST_SECRET,
    baseURL: TEST_BASE_URL,
    emailSender: createNoOpEmailSender(),
    rateLimitEnabled: false,
    secureCookies: false,
  });
}

export const auth = process.env.NODE_ENV === 'test' ? createAuthForTests() : createAuthFromEnvironment();
