import { describe, expect, it, vi } from 'vitest';
import {
  createNoOpEmailSender,
  createResendEmailSender,
  type AuthEmailMessage,
} from './email.ts';

const MESSAGE: AuthEmailMessage = {
  user: {
    id: 'user_1',
    email: 'user@example.com',
    name: 'Test User',
  },
  url: 'https://unstuck-app.online/api/auth/verify-email?token=test-token',
  token: 'test-token',
};

function createFetchMock(status: number) {
  return vi.fn(
    async (
      _input: Parameters<typeof fetch>[0],
      _init?: Parameters<typeof fetch>[1],
    ): Promise<Response> => {
      void _input;
      void _init;
      return new Response(null, { status });
    },
  );
}

describe('createResendEmailSender', () => {
  const config = {
    apiKey: 're_test_key',
    from: 'UNSTUCK <no-reply@example.com>',
  };

  it('sends verification email through the Resend REST API', async () => {
    const fetchImpl = createFetchMock(200);
    const sender = createResendEmailSender({ ...config, fetchImpl });

    await sender.sendVerificationEmail(MESSAGE);

    expect(fetchImpl).toHaveBeenCalledWith('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.from,
        to: [MESSAGE.user.email],
        subject: 'Verify your UNSTUCK email address',
        text: `Confirm your email address: ${MESSAGE.url}`,
      }),
    });
  });

  it('sends password reset email through the Resend REST API', async () => {
    const fetchImpl = createFetchMock(200);
    const sender = createResendEmailSender({ ...config, fetchImpl });

    await sender.sendResetPassword(MESSAGE);

    expect(fetchImpl).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          from: config.from,
          to: [MESSAGE.user.email],
          subject: 'Reset your UNSTUCK password',
          text: `Reset your password: ${MESSAGE.url}`,
        }),
      }),
    );
  });

  it('sends account deletion verification email through the Resend REST API', async () => {
    const fetchImpl = createFetchMock(200);
    const sender = createResendEmailSender({ ...config, fetchImpl });

    await sender.sendDeleteAccountVerification(MESSAGE);

    expect(fetchImpl).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        body: JSON.stringify({
          from: config.from,
          to: [MESSAGE.user.email],
          subject: 'Confirm deletion of your UNSTUCK account',
          text: `Confirm permanent account deletion: ${MESSAGE.url}`,
        }),
      }),
    );
  });

  it('rejects when Resend returns a failure status', async () => {
    const fetchImpl = createFetchMock(500);
    const sender = createResendEmailSender({ ...config, fetchImpl });

    await expect(sender.sendResetPassword(MESSAGE)).rejects.toThrow(
      'Resend email request failed with status 500.',
    );
  });
});

describe('createNoOpEmailSender', () => {
  it('resolves every email method without making a request', async () => {
    const sender = createNoOpEmailSender();

    await expect(sender.sendVerificationEmail(MESSAGE)).resolves.toBeUndefined();
    await expect(sender.sendResetPassword(MESSAGE)).resolves.toBeUndefined();
    await expect(sender.sendDeleteAccountVerification(MESSAGE)).resolves.toBeUndefined();
  });
});
