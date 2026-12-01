import { memoryAdapter } from 'better-auth/adapters/memory';
import type { BetterAuthOptions } from 'better-auth';
import { describe, expect, it, vi } from 'vitest';
import {
  createAuth,
  createAuthOptions,
  ONE_DAY_IN_SECONDS,
  ONE_HOUR_IN_SECONDS,
  SEVEN_DAYS_IN_SECONDS,
  type CreateAuthConfig,
} from './auth-config.ts';
import type { AuthEmailSender } from './email.ts';

const BASE_URL = 'https://unstuck-app.online';

type SendVerificationEmail = NonNullable<
  NonNullable<BetterAuthOptions['emailVerification']>['sendVerificationEmail']
>;
type EmailData = Parameters<SendVerificationEmail>[0];

const EMAIL_DATA: EmailData = {
  user: {
    id: 'user_1',
    name: 'Test User',
    email: 'user@example.com',
    emailVerified: false,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
  },
  url: `${BASE_URL}/verify-email?token=test-token`,
  token: 'test-token',
};

function createConfig(): {
  config: CreateAuthConfig;
  verification: ReturnType<typeof vi.fn>;
  reset: ReturnType<typeof vi.fn>;
  deletion: ReturnType<typeof vi.fn>;
} {
  const verification = vi.fn(async (): Promise<void> => {});
  const reset = vi.fn(async (): Promise<void> => {});
  const deletion = vi.fn(async (): Promise<void> => {});
  const emailSender: AuthEmailSender = {
    sendVerificationEmail: verification,
    sendResetPassword: reset,
    sendDeleteAccountVerification: deletion,
  };

  return {
    config: {
      database: memoryAdapter(createMemoryTables(), {}),
      secret: 'unstuck-test-secret-not-for-production-00000001',
      baseURL: BASE_URL,
      emailSender,
    },
    verification,
    reset,
    deletion,
  };
}

function createMemoryTables() {
  return { user: [], session: [], account: [], verification: [], rateLimit: [] };
}

describe('createAuthOptions', () => {
  it('enables mandatory email verification and secure password policy', () => {
    const { config } = createConfig();
    const options = createAuthOptions(config);

    expect(options.appName).toBe('UNSTUCK');
    expect(options.baseURL).toBe(BASE_URL);
    expect(options.trustedOrigins).toEqual([BASE_URL]);
    expect(options.emailAndPassword).toMatchObject({
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: ONE_HOUR_IN_SECONDS,
      revokeSessionsOnPasswordReset: true,
    });
  });

  it('uses seven-day sliding sessions', () => {
    const { config } = createConfig();
    const options = createAuthOptions(config);

    expect(options.session).toEqual({
      expiresIn: SEVEN_DAYS_IN_SECONDS,
      updateAge: ONE_DAY_IN_SECONDS,
      freshAge: ONE_DAY_IN_SECONDS,
    });
  });

  it('enables database rate limiting with stricter authentication rules', () => {
    const { config } = createConfig();
    const options = createAuthOptions(config);

    expect(options.rateLimit).toEqual({
      enabled: true,
      storage: 'database',
      customRules: {
        '/sign-up/email': { window: 10, max: 3 },
        '/sign-in/email': { window: 10, max: 3 },
        '/request-password-reset': { window: 10, max: 3 },
      },
    });
  });

  it('uses HttpOnly, SameSite=Lax and Secure cookies for HTTPS origins', () => {
    const { config } = createConfig();
    const options = createAuthOptions(config);

    expect(options.advanced?.defaultCookieAttributes).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
    });
    expect(options.advanced?.ipAddress?.ipAddressHeaders).toEqual(['x-client-ip']);
  });

  it('does not mark cookies Secure for local HTTP origins', () => {
    const { config } = createConfig();
    const options = createAuthOptions({ ...config, baseURL: 'http://localhost:5173' });

    expect(options.advanced?.defaultCookieAttributes).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
    });
  });

  it('dispatches verification, reset and deletion emails through the injected sender', async () => {
    const { config, verification, reset, deletion } = createConfig();
    const options = createAuthOptions(config);

    await options.emailVerification?.sendVerificationEmail?.(EMAIL_DATA);
    await options.emailAndPassword?.sendResetPassword?.(EMAIL_DATA);
    await options.user?.deleteUser?.sendDeleteAccountVerification?.(EMAIL_DATA);

    expect(verification).toHaveBeenCalledWith(EMAIL_DATA);
    expect(reset).toHaveBeenCalledWith(EMAIL_DATA);
    expect(deletion).toHaveBeenCalledWith(EMAIL_DATA);
  });

  it('logs email delivery failures without rejecting the auth callback', async () => {
    const { config, verification } = createConfig();
    verification.mockRejectedValueOnce(new Error('mail is down'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const options = createAuthOptions(config);

    await options.emailVerification?.sendVerificationEmail?.(EMAIL_DATA);

    await vi.waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith(
        'UNSTUCK auth email delivery failed',
        expect.any(Error),
      );
    });
    errorSpy.mockRestore();
  });
});

describe('createAuth', () => {
  it('returns a Better Auth instance with a handler and session API', async () => {
    const { config } = createConfig();
    const auth = createAuth(config);

    expect(typeof auth.handler).toBe('function');
    expect(auth.api.getSession).toBeTypeOf('function');
    expect((await auth.$context).options.appName).toBe('UNSTUCK');
  });
});
