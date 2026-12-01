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

function authEmailHtml(url: string, title: string, description: string, action: string): string {
  const protocol = new URL(url).protocol;
  if (protocol !== 'https:' && protocol !== 'http:') throw new Error('Invalid auth email URL.');
  // Escape the attribute without rebuilding the URL or altering its token.
  const href = url.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${title}</title></head>
<body style="margin:0;background:#f6f7fb;color:#0f172a;font-family:Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f7fb">
    <tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px">
        <tr><td style="padding:24px">
          <p style="margin:0 0 16px;color:#4f46e5;font-weight:bold;letter-spacing:2px">UNSTUCK</p>
          <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25">${title}</h1>
          <p style="margin:0 0 24px;line-height:1.5">${description}</p>
          <a href="${href}" style="display:inline-block;background:#4f46e5;color:#ffffff;padding:12px 18px;border-radius:8px;font-weight:bold;text-decoration:none">${action}</a>
          <p style="margin:24px 0 0;color:#475569;font-size:14px;line-height:1.5">If you did not request this email, you can ignore it.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

function createResendSender(
  config: ResendEmailSenderConfig,
  subject: (message: AuthEmailMessage) => string,
  text: (message: AuthEmailMessage) => string,
  html?: (message: AuthEmailMessage) => string,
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
        html: html?.(message),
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
      ({ url }) => authEmailHtml(url, 'Verify your email address',
        'Confirm your email address to finish setting up your UNSTUCK account.', 'Verify email'),
    ),
    sendResetPassword: createResendSender(
      config,
      () => 'Reset your UNSTUCK password',
      ({ url }) => `Reset your password: ${url}`,
      ({ url }) => authEmailHtml(url, 'Reset your password',
        'Use the link below to choose a new password for your UNSTUCK account.', 'Reset password'),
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
