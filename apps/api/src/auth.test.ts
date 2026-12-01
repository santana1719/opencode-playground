import { describe, expect, it } from 'vitest';
import { readAuthEnvironment } from './auth.ts';

const VALID_ENV = {
  DATABASE_URL: 'postgresql://user:fake-password@example.com:5432/unstuck?sslmode=require',
  BETTER_AUTH_SECRET: 'a-secure-secret-with-more-than-thirty-two-characters',
  BETTER_AUTH_URL: 'https://unstuck-app.online',
  RESEND_API_KEY: 're_fake_test_key',
  EMAIL_FROM: 'UNSTUCK <no-reply@example.com>',
  NODE_ENV: 'production',
};

describe('readAuthEnvironment', () => {
  it('returns the validated auth environment', () => {
    expect(readAuthEnvironment(VALID_ENV)).toEqual({
      databaseUrl: VALID_ENV.DATABASE_URL,
      secret: VALID_ENV.BETTER_AUTH_SECRET,
      baseURL: VALID_ENV.BETTER_AUTH_URL,
      resendApiKey: VALID_ENV.RESEND_API_KEY,
      emailFrom: VALID_ENV.EMAIL_FROM,
    });
  });

  it.each([
    'DATABASE_URL',
    'BETTER_AUTH_SECRET',
    'BETTER_AUTH_URL',
    'RESEND_API_KEY',
    'EMAIL_FROM',
  ])('rejects a missing %s', (name) => {
    expect(() => readAuthEnvironment({ ...VALID_ENV, [name]: '   ' })).toThrow(
      `${name} is required for UNSTUCK authentication.`,
    );
  });

  it('rejects a short auth secret', () => {
    expect(() =>
      readAuthEnvironment({ ...VALID_ENV, BETTER_AUTH_SECRET: 'too-short' }),
    ).toThrow('BETTER_AUTH_SECRET must contain at least 32 characters.');
  });

  it('rejects a relative auth base URL', () => {
    expect(() => readAuthEnvironment({ ...VALID_ENV, BETTER_AUTH_URL: '/api' })).toThrow(
      'BETTER_AUTH_URL must be an absolute http(s) URL.',
    );
  });

  it('rejects a non-HTTPS auth base URL in production', () => {
    expect(() =>
      readAuthEnvironment({ ...VALID_ENV, BETTER_AUTH_URL: 'http://unstuck-app.online' }),
    ).toThrow('BETTER_AUTH_URL must use https in production.');
  });

  it('allows an HTTP auth base URL outside production', () => {
    expect(() =>
      readAuthEnvironment({
        ...VALID_ENV,
        BETTER_AUTH_URL: 'http://localhost:5173',
        NODE_ENV: 'development',
      }),
    ).not.toThrow();
  });

  it('rejects an invalid email sender address', () => {
    expect(() =>
      readAuthEnvironment({ ...VALID_ENV, EMAIL_FROM: 'not-an-email' }),
    ).toThrow('EMAIL_FROM must be a valid email address.');
  });
});
