import { rmdir } from 'node:fs/promises';

export default async function teardown() {
  // Tests remove their own messages. Never recursively delete a supplied path.
  if (process.env.UNSTUCK_TEST_INBOX) await rmdir(process.env.UNSTUCK_TEST_INBOX);
}
