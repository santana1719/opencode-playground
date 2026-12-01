// Local Playwright service. Use the real routers and auth configuration, but
// keep all records in memory and deliver test mail to a private temporary inbox.
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { createAuth } from '../apps/api/src/auth-config.ts';
import { createTestAuthDatabase } from '../apps/api/src/auth.ts';
import type { AuthEmailMessage } from '../apps/api/src/email.ts';
import { createInMemoryDemoEntriesRepository } from '../apps/api/src/repositories/demo-entries.ts';
import { createInMemoryPersonalDataRepository } from '../apps/api/src/repositories/personal-entries.ts';
import { createApp } from '../apps/api/src/server.ts';

const inbox = process.env.UNSTUCK_TEST_INBOX;
if (!inbox || process.env.NODE_ENV !== 'test') throw new Error('Run through Playwright.');

async function deliver({ user, url }: AuthEmailMessage) {
  const match = /^([a-f0-9-]{36})@example\.test$/.exec(user.email);
  if (match) await writeFile(join(inbox!, match[1]), url, { mode: 0o600 });
}

const auth = createAuth({
  database: memoryAdapter(createTestAuthDatabase(), {}),
  baseURL: `http://localhost:${process.env.WEB_PORT || 5173}`,
  secret: randomBytes(32).toString('hex'),
  emailSender: {
    sendVerificationEmail: deliver,
    sendResetPassword: deliver,
    async sendDeleteAccountVerification() {},
  },
});
createApp({
  auth, demoRepository: createInMemoryDemoEntriesRepository([]),
  personalRepository: createInMemoryPersonalDataRepository(),
}).listen(Number(process.env.API_PORT) || 3001, 'localhost');
