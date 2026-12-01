import { randomUUID } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

test('verified account persists entries and feedback; password recovery preserves both histories', async ({ page }) => {
  const id = randomUUID();
  const email = `${id}@example.test`;
  const mail = join(process.env.UNSTUCK_TEST_INBOX!, id);
  const password = 'Fictional password 123';
  const guestKey = 'unstuck.personalEntries.v1';
  const guestTask = 'Guest-only reading list';
  const accountTask = 'Account-only essay';
  const writes: string[] = [];
  page.on('request', req => {
    if (req.url().includes('/api/') && req.postData()) writes.push(req.postData()!);
  });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const entries = page.getByRole('region', { name: 'My entries' });
  async function record(title: string) {
    await entries.getByLabel('Task Description').fill(title);
    await entries.getByLabel('Procrastination Reason').selectOption('tiredness');
    await button('Record entry').click();
    await expect(entries.getByText(title)).toBeVisible();
  }
  async function login(value: string) {
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(value);
    await button('Sign in').click();
  }
  async function followMail() {
    await expect.poll(() => readFile(mail, 'utf8').catch(() => '')).toContain('/api/auth/');
    const link = await readFile(mail, 'utf8');
    await rm(mail);
    expect(new URL(link).origin).toBe(new URL(page.url()).origin);
    await page.goto(link);
  }
  try {
    await page.goto('/');
    await record(guestTask);
    const local = await page.evaluate(k => localStorage.getItem(k), guestKey);
    await button('Need an account? Register').click();
    await page.getByLabel('Name', { exact: true }).fill('Example User');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await button('Create account').click();
    await expect(page.getByText('Check your email to verify your address.')).toBeVisible();
    await button('Already have an account? Sign in').click();
    await login(password);
    await expect(page.getByRole('alert')).toHaveText('Verify your email before signing in.');
    await button('Resend verification email').click();
    await expect(page.getByText('Check your email to verify your address.')).toBeVisible();
    await followMail();
    await expect(page.getByText('Email verified. You can sign in now.')).toBeVisible();
    await login(password);
    await expect(button('Sign out')).toBeVisible();
    await expect(entries.getByText(guestTask)).toHaveCount(0);
    await record(accountTask);
    await button('Get strategy').click();
    await page.getByRole('radio', { name: 'Helped', exact: true }).check();
    await button('Save feedback').click();
    await expect(page.getByText('Saved Strategy Feedback:')).toBeVisible();
    await page.reload();
    await expect(entries.getByText(accountTask)).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Helped', exact: true })).toBeDisabled();
    await expect(page.getByRole('region', { name: 'Basic Insights' }).getByText('Tiredness 1')).toBeVisible();
    await button('Sign out').click();
    await expect(entries.getByText(guestTask)).toBeVisible();
    await expect(entries.getByText(accountTask)).toHaveCount(0);
    await button('Forgot password?').click();
    await page.getByLabel('Email', { exact: true }).fill(email);
    await button('Send reset link').click();
    await followMail();
    await page.getByLabel('New password', { exact: true }).fill(password + ' new');
    await button('Reset password').click();
    await expect(page.getByText('Password reset. You can sign in now.')).toBeVisible();
    await login(password + ' new');
    await expect(entries.getByText(accountTask)).toBeVisible();
    expect(await page.evaluate(k => localStorage.getItem(k), guestKey)).toBe(local);
    expect(await page.evaluate(() => localStorage.getItem('unstuck.strategyAttempts.v1'))).toBeNull();
    expect(writes.join('\n')).not.toContain(guestTask);
  } finally {
    await rm(mail, { force: true });
  }
});
