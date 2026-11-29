import { expect, test, type Page } from '@playwright/test';

const ENTRIES_KEY = 'unstuck.personalEntries.v1';
const DEMO_PATTERN = '**/api/demo/entries';
const EMPTY_INSIGHTS = 'No personal entries yet, so there are no insights to show.';

interface StoredEntry {
  id: string;
  taskDescription: string;
  procrastinationReason: string;
  recordedAt: string;
  ownerId: string;
}

function personalEntry(reason: string, index: number): StoredEntry {
  return {
    id: `3f2504e0-4f89-41d3-9a0c-0305e82c33${index.toString().padStart(2, '0')}`,
    taskDescription: `Personal task ${index + 1}`,
    procrastinationReason: reason,
    recordedAt: '2026-11-25T12:00:00.000Z',
    ownerId: 'public_demo',
  };
}

async function stubDemoEntries(page: Page, status = 200) {
  await page.route(DEMO_PATTERN, (route) =>
    route.fulfill({
      status,
      contentType: 'application/json',
      body:
        status === 200
          ? JSON.stringify({
              entries: Array.from({ length: 14 }, (_, index) => ({
                ...personalEntry('fear_of_failure', index),
                taskDescription: `Fictional task ${index + 1}`,
              })),
            })
          : JSON.stringify({
              error: {
                code: 'DEMO_DATA_UNAVAILABLE',
                message: 'Could not load Demo Data.',
              },
            }),
    }),
  );
}

async function seedPersonalEntries(page: Page, reasons: readonly string[]) {
  await page.goto('/');
  await page.evaluate(
    ({ key, entries }) => {
      localStorage.setItem(key, JSON.stringify(entries));
    },
    { key: ENTRIES_KEY, entries: reasons.map(personalEntry) },
  );
  await page.reload();
}

test('charts personal reasons only, ordered by count, and keeps them after a refresh', async ({
  page,
}) => {
  await stubDemoEntries(page);
  await seedPersonalEntries(page, ['feeling_overwhelmed', 'tiredness', 'feeling_overwhelmed']);

  const insights = page.getByRole('region', { name: 'Basic Insights' });
  const rows = insights.getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toHaveText('Feeling overwhelmed 2');
  await expect(rows.nth(1)).toHaveText('Tiredness 1');
  await expect(insights.getByText('Fear of failure')).toHaveCount(0);

  const bars = insights.getByRole('img');
  await expect(bars.nth(0)).toHaveAttribute(
    'aria-label',
    'Feeling overwhelmed: 2 of 3 personal entries',
  );
  await expect(bars.nth(1)).toHaveAttribute('aria-label', 'Tiredness: 1 of 3 personal entries');
  const widths = await bars.evaluateAll((elements) =>
    elements.map((element) => (element.firstElementChild as HTMLElement | null)?.style.width ?? ''),
  );
  expect(widths).toEqual(['100%', '50%']);

  await page.reload();
  await expect(rows.nth(0)).toHaveText('Feeling overwhelmed 2');
  await expect(rows.nth(1)).toHaveText('Tiredness 1');
});

test('breaks equal counts by catalog order', async ({ page }) => {
  await stubDemoEntries(page);
  await seedPersonalEntries(page, ['tiredness', 'low_motivation']);

  const rows = page.getByRole('region', { name: 'Basic Insights' }).getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toHaveText('Low motivation 1');
  await expect(rows.nth(1)).toHaveText('Tiredness 1');
});

test('shows the exact empty state while Demo Data loads successfully', async ({ page }) => {
  await stubDemoEntries(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const insights = page.getByRole('region', { name: 'Basic Insights' });
  await expect(insights.getByText(EMPTY_INSIGHTS)).toBeVisible();
  await expect(insights.getByRole('list')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Demo Data' }).getByRole('listitem')).toHaveCount(14);
});

test('keeps insights available when the Demo Data request fails', async ({ page }) => {
  await stubDemoEntries(page, 500);
  await seedPersonalEntries(page, ['low_motivation']);

  await expect(
    page
      .getByRole('region', { name: 'Demo Data' })
      .getByText('Could not load Demo Data. Your entries are still available.'),
  ).toBeVisible();
  const rows = page.getByRole('region', { name: 'Basic Insights' }).getByRole('listitem');
  await expect(rows).toHaveCount(1);
  await expect(rows.nth(0)).toHaveText('Low motivation 1');
});

test('does not require horizontal scrolling with chart rows at either test viewport', async ({
  page,
}) => {
  await stubDemoEntries(page);
  await seedPersonalEntries(page, ['feeling_overwhelmed', 'tiredness']);

  for (const viewport of [
    { width: 360, height: 640 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow, `horizontal overflow at ${viewport.width}px`).toBe(false);
  }
});
