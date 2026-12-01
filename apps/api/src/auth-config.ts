// Shared Better Auth configuration. The production instance reads its database
// and email settings from the environment; tests inject a memory adapter and a
// mock email sender so no Neon connection or external email request is needed.

import { betterAuth, type BetterAuthOptions } from 'better-auth';
import type { AuthEmailSender } from './email.ts';

export const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60;
export const ONE_DAY_IN_SECONDS = 24 * 60 * 60;
export const ONE_HOUR_IN_SECONDS = 60 * 60;

export interface CreateAuthConfig {
  database: NonNullable<BetterAuthOptions['database']>;
  secret: string;
  baseURL: string;
  emailSender: AuthEmailSender;
  rateLimitEnabled?: boolean;
  secureCookies?: boolean;
}

function dispatchEmail(send: () => Promise<void>): void {
  // Better Auth docs recommend not awaiting email delivery inside auth
  // callbacks to avoid exposing provider latency as a timing side channel.
  void send().catch((error: unknown) => {
    console.error('UNSTUCK auth email delivery failed', error);
  });
}

export function createAuthOptions(config: CreateAuthConfig): BetterAuthOptions {
  const secureCookies = config.secureCookies ?? config.baseURL.startsWith('https://');

  return {
    appName: 'UNSTUCK',
    baseURL: config.baseURL,
    secret: config.secret,
    database: config.database,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: ONE_HOUR_IN_SECONDS,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url, token }) => {
        dispatchEmail(() => config.emailSender.sendResetPassword({ user, url, token }));
      },
    },
    emailVerification: {
      sendVerificationEmail: async ({ user, url, token }) => {
        dispatchEmail(() => config.emailSender.sendVerificationEmail({ user, url, token }));
      },
    },
    user: {
      deleteUser: {
        enabled: true,
        deleteTokenExpiresIn: ONE_DAY_IN_SECONDS,
        sendDeleteAccountVerification: async ({ user, url, token }) => {
          dispatchEmail(() =>
            config.emailSender.sendDeleteAccountVerification({ user, url, token }),
          );
        },
      },
    },
    session: {
      expiresIn: SEVEN_DAYS_IN_SECONDS,
      updateAge: ONE_DAY_IN_SECONDS,
      freshAge: ONE_DAY_IN_SECONDS,
    },
    rateLimit: {
      enabled: config.rateLimitEnabled ?? true,
      storage: 'database',
      customRules: {
        '/sign-up/email': { window: 10, max: 3 },
        '/sign-in/email': { window: 10, max: 3 },
        '/request-password-reset': { window: 10, max: 3 },
      },
    },
    trustedOrigins: [config.baseURL],
    advanced: {
      ipAddress: {
        ipAddressHeaders: ['x-client-ip'],
      },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        secure: secureCookies,
      },
    },
  };
}

export function createAuth(config: CreateAuthConfig) {
  return betterAuth(createAuthOptions(config));
}
