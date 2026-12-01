// Transactional email delivery for Better Auth. Resend is called through its
// REST API so no additional SDK dependency is needed. Tests inject a mock
// sender or a fetch implementation.

export interface AuthEmailUser {
  id: string;
  email: string;
  name?: string | null;
}

export interface AuthEmailMessage {
  user: AuthEmailUser;
  url: string;
  token: string;
}

export interface AuthEmailSender {
  sendVerificationEmail(message: AuthEmailMessage): Promise<void>;
  sendResetPassword(message: AuthEmailMessage): Promise<void>;
  sendDeleteAccountVerification(message: AuthEmailMessage): Promise<void>;
}

export interface ResendEmailSenderConfig {
  apiKey: string;
  from: string;
  fetchImpl?: typeof fetch;
}

const RESEND_EMAILS_URL = 'https://api.resend.com/emails';

function createResendSender(
  config: ResendEmailSenderConfig,
  subject: (message: AuthEmailMessage) => string,
  text: (message: AuthEmailMessage) => string,
): (message: AuthEmailMessage) => Promise<void> {
  const fetchImpl = config.fetchImpl ?? fetch;

  return async (message) => {
    const response = await fetchImpl(RESEND_EMAILS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.from,
        to: [message.user.email],
        subject: subject(message),
        text: text(message),
      }),
    });

    if (!response.ok) {
      throw new Error(`Resend email request failed with status ${response.status}.`);
    }
  };
}

export function createResendEmailSender(config: ResendEmailSenderConfig): AuthEmailSender {
  return {
    sendVerificationEmail: createResendSender(
      config,
      () => 'Verify your UNSTUCK email address',
      ({ url }) => `Confirm your email address: ${url}`,
    ),
    sendResetPassword: createResendSender(
      config,
      () => 'Reset your UNSTUCK password',
      ({ url }) => `Reset your password: ${url}`,
    ),
    sendDeleteAccountVerification: createResendSender(
      config,
      () => 'Confirm deletion of your UNSTUCK account',
      ({ url }) => `Confirm permanent account deletion: ${url}`,
    ),
  };
}

export function createNoOpEmailSender(): AuthEmailSender {
  return {
    async sendVerificationEmail() {},
    async sendResetPassword() {},
    async sendDeleteAccountVerification() {},
  };
}
