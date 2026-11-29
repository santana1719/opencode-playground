import { expect, test } from '@playwright/test';

const ENTRIES_KEY = 'unstuck.personalEntries.v1';
const THEME_KEY = 'unstuck.theme.v1';
const LOCALE_KEY = 'unstuck.locale.v1';

async function clearPreferences(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

test('respects the system color scheme and persists an explicit theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await clearPreferences(page);

  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBeNull();

  const themeSwitcher = page.getByRole('group', { name: 'Theme' });
  await themeSwitcher.getByRole('button', { name: 'Light theme' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe('light');

  await themeSwitcher.getByRole('button', { name: 'Dark theme' }).click();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();

  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.locator('html')).toHaveAttribute('style', /color-scheme: dark/);
});

test('switches to Ukrainian, translates validation and keeps stored timestamps in ISO', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await clearPreferences(page);

  const languageSwitcher = page.getByRole('group', { name: 'Language' });
  await languageSwitcher.getByRole('button', { name: 'UA' }).click();

  await expect(page.getByRole('heading', { name: 'Мої записи', level: 2 })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  expect(await page.evaluate((key) => localStorage.getItem(key), LOCALE_KEY)).toBe('ua');

  const myEntries = page.getByRole('region', { name: 'Мої записи' });
  await myEntries.getByRole('button', { name: 'Записати' }).click();
  await expect(myEntries.getByText('Введіть опис справи.')).toBeVisible();
  await expect(myEntries.getByText('Виберіть причину прокрастинації.')).toBeVisible();

  await page.clock.setFixedTime(new Date('2026-11-25T12:34:00.000Z'));
  await myEntries.getByRole('textbox', { name: 'Опис справи' }).fill('Закінчити звіт');
  await myEntries
    .getByRole('combobox', { name: 'Причина прокрастинації' })
    .selectOption({ label: 'Страх невдачі' });
  await myEntries.getByRole('button', { name: 'Записати' }).click();
  await myEntries.getByRole('button', { name: 'Отримати стратегію' }).click();

  await expect(
    myEntries.getByText('Напишіть перший, недосконалий варіант'),
  ).toBeVisible();
  await expect(myEntries.getByRole('radio', { name: 'Допомогло', exact: true })).toBeVisible();

  const recordedTime = myEntries.locator('time[datetime="2026-11-25T12:34:00.000Z"]');
  await expect(recordedTime).toHaveCount(1);
  await expect(recordedTime).toHaveText(/лист/);
  await expect(recordedTime).not.toHaveText(/Nov/);

  const stored = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? '[]') as { procrastinationReason: string }[],
    ENTRIES_KEY,
  );
  expect(stored[0].procrastinationReason).toBe('fear_of_failure');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Мої записи', level: 2 })).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Мої записи' })
      .getByText('Напишіть перший, недосконалий варіант', { exact: true }),
  ).toBeVisible();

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

test('translates Demo Data titles in Ukrainian without overflowing on mobile', async ({ page }) => {
  const englishTitle =
    'Create a detailed presentation about an unfamiliar subject that requires reading several long research articles, comparing different sources, organizing the information into logical sections, preparing visual examples, writing speaker notes, and checking every reference before submitting the final version';
  const ukrainianTitle =
    'Підготувати детальну презентацію на незнайому тему: прочитати кілька довгих наукових статей, порівняти джерела, структурувати інформацію, підготувати приклади, написати тези для виступу й перевірити всі посилання перед здачею';

  await clearPreferences(page);
  await page.route('**/api/demo/entries', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        entries: [
          {
            id: '3f2504e0-4f89-41d3-9a0c-0305e82c3309',
            taskDescription: englishTitle,
            procrastinationReason: 'feeling_overwhelmed',
            recordedAt: '2026-11-14T00:00:00.000Z',
            ownerId: 'public_demo',
          },
        ],
      }),
    }),
  );
  await page.reload();

  await expect(page.getByText(englishTitle)).toBeVisible();
  await page.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'UA' }).click();

  const demoData = page.getByRole('region', { name: 'Приклади' });
  await expect(demoData.getByText(ukrainianTitle)).toBeVisible();
  await expect(demoData.getByText(englishTitle)).toHaveCount(0);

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
