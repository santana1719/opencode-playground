import { expect, test } from '@playwright/test';

const ENTRIES_KEY = 'unstuck.personalEntries.v1';
const ATTEMPTS_KEY = 'unstuck.strategyAttempts.v1';

interface StoredAttempt {
  id: string;
  entryId: string;
  strategyCode: string;
  feedback: string | null;
  feedbackRecordedAt: string | null;
}

async function createAttempt(page: import('@playwright/test').Page) {
  await page.clock.setFixedTime(new Date('2026-11-25T12:00:00.000Z'));
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const myEntries = page.getByRole('region', { name: 'My entries' });
  await myEntries.getByRole('textbox', { name: 'Task Description' }).fill('Finish the report');
  await myEntries
    .getByRole('combobox', { name: 'Procrastination Reason' })
    .selectOption({ label: 'Fear of failure' });
  await myEntries.getByRole('button', { name: 'Record entry' }).click();
  await myEntries.getByRole('button', { name: 'Get strategy' }).click();
  return myEntries;
}

test('evaluates a strategy, saves feedback, and makes it read-only after refresh', async ({
  page,
}) => {
  const myEntries = await createAttempt(page);

  await expect(myEntries.getByRole('button', { name: 'Save feedback' })).toBeVisible();
  await expect(myEntries.getByText('Saved Strategy Feedback:')).toHaveCount(0);
  await expect(myEntries.getByText('Feedback recorded:')).toHaveCount(0);

  await page.clock.setFixedTime(new Date('2026-11-25T12:34:00.000Z'));
  await myEntries.getByRole('radio', { name: 'Helped', exact: true }).check();
  await myEntries.getByRole('button', { name: 'Save feedback' }).click();

  await expect(myEntries.getByText('Saved Strategy Feedback: Helped')).toBeVisible();
  await expect(myEntries.getByText('Feedback recorded: 25 Nov 2026, 12:34 UTC')).toBeVisible();
  await expect(myEntries.getByText('25 Nov 2026, 12:34 UTC')).toHaveAttribute(
    'datetime',
    '2026-11-25T12:34:00.000Z',
  );
  await expect(myEntries.getByRole('button', { name: 'Save feedback' })).toHaveCount(0);
  await expect(myEntries.getByRole('radio')).toHaveCount(3);
  for (const radio of await myEntries.getByRole('radio').all()) {
    await expect(radio).toBeDisabled();
  }

  const stored = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? '[]') as StoredAttempt[],
    ATTEMPTS_KEY,
  );
  expect(stored[0]).toMatchObject({
    feedback: 'helped',
    feedbackRecordedAt: '2026-11-25T12:34:00.000Z',
  });

  await page.reload();
  const afterRefresh = page.getByRole('region', { name: 'My entries' });
  await expect(afterRefresh.getByText('Saved Strategy Feedback: Helped')).toBeVisible();
  await expect(afterRefresh.getByText('Feedback recorded: 25 Nov 2026, 12:34 UTC')).toBeVisible();
  await expect(afterRefresh.getByText('25 Nov 2026, 12:34 UTC')).toHaveAttribute(
    'datetime',
    '2026-11-25T12:34:00.000Z',
  );
  await expect(afterRefresh.getByRole('button', { name: 'Save feedback' })).toHaveCount(0);
});

test('requires feedback before saving and keeps the attempt unevaluated', async ({ page }) => {
  const myEntries = await createAttempt(page);

  await myEntries.getByRole('button', { name: 'Save feedback' }).click();
  await expect(myEntries.getByText('Choose whether the strategy helped.')).toBeVisible();

  const stored = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? '[]') as StoredAttempt[],
    ATTEMPTS_KEY,
  );
  expect(stored[0]).toMatchObject({ feedback: null, feedbackRecordedAt: null });
  expect(await page.evaluate((key) => localStorage.getItem(key), ENTRIES_KEY)).toBeTruthy();
});
