import { expect, test, type Page } from '@playwright/test';

const DEMO_PATTERN = /\/api\/demo\/entries(\?|$)/;
const ENTRIES_KEY = 'unstuck.personalEntries.v1';
const ATTEMPTS_KEY = 'unstuck.strategyAttempts.v1';

interface DemoEntry {
  id: string;
  taskDescription: string;
  procrastinationReason: string;
  recordedAt: string;
  ownerId: string;
}

const EXAM_TITLE = 'Start studying for a mathematics exam';

function demoEntries(): DemoEntry[] {
  return Array.from({ length: 14 }, (_, index) => ({
    id: `3f2504e0-4f89-41d3-9a0c-0305e82c33${index.toString().padStart(2, '0')}`,
    taskDescription: index === 0 ? EXAM_TITLE : `Fictional task ${index + 1}`,
    procrastinationReason: index === 0 ? 'feeling_overwhelmed' : 'fear_of_failure',
    recordedAt: `2026-11-${(index + 1).toString().padStart(2, '0')}T00:00:00.000Z`,
    ownerId: 'public_demo',
  }));
}

interface StubOptions {
  status?: number;
  filter?: (url: URL, entries: DemoEntry[]) => DemoEntry[];
}

async function stubDemo(page: Page, options: StubOptions = {}) {
  const searches: string[] = [];
  const methods: string[] = [];
  const bodies: (string | null)[] = [];

  await page.route(DEMO_PATTERN, async (route) => {
    const url = new URL(route.request().url());
    searches.push(url.search);
    methods.push(route.request().method());
    bodies.push(route.request().postData());

    const status = options.status ?? 200;
    const body =
      status === 200
        ? { entries: options.filter ? options.filter(url, demoEntries()) : demoEntries() }
        : {
            error: {
              code: 'INVALID_DEMO_DATA_QUERY',
              message: 'Invalid Demo Data query.',
            },
          };

    await route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });

  return { searches, methods, bodies };
}

test('keeps the no-query request and all 14 Demo Data cards backward compatible', async ({
  page,
}) => {
  const captured = await stubDemo(page);
  await page.goto('/');

  const demoData = page.getByRole('region', { name: 'Demo Data' });
  await expect(demoData.getByRole('listitem')).toHaveCount(14);
  expect(captured.searches[0]).toBe('');
  expect(captured.methods[0]).toBe('GET');
  expect(captured.bodies[0]).toBeNull();
});

test('searches English and Ukrainian Task Descriptions through the API', async ({ page }) => {
  const captured = await stubDemo(page, {
    filter: (url, entries) => {
      const q = (url.searchParams.get('q') ?? '').toLocaleLowerCase('uk');
      if (q === '') return entries;
      return entries.filter(
        (entry) =>
          entry.taskDescription.toLocaleLowerCase('uk').includes(q) ||
          (entry.taskDescription === EXAM_TITLE && 'Почати підготовку до іспиту з математики'.toLocaleLowerCase('uk').includes(q)),
      );
    },
  });
  await page.goto('/');

  const demoData = page.getByRole('region', { name: 'Demo Data' });
  await demoData.getByRole('searchbox', { name: 'Search demo tasks' }).fill('exam');
  await expect.poll(() => captured.searches.at(-1)).toBe('?q=exam');
  await expect(demoData.getByRole('listitem')).toHaveCount(1);
  await expect(demoData.getByText(EXAM_TITLE)).toBeVisible();

  await demoData.getByRole('searchbox', { name: 'Search demo tasks' }).fill('іспиту');
  await expect.poll(() => captured.searches.at(-1)).toBe('?q=%D1%96%D1%81%D0%BF%D0%B8%D1%82%D1%83');
  await expect(demoData.getByRole('listitem')).toHaveCount(1);
});

test('combines reason filtering with oldest-first sorting', async ({ page }) => {
  const captured = await stubDemo(page, {
    filter: (url, entries) =>
      entries
        .filter((entry) => entry.procrastinationReason === url.searchParams.get('reason'))
        .sort((left, right) => left.recordedAt.localeCompare(right.recordedAt)),
  });
  await page.goto('/');

  const demoData = page.getByRole('region', { name: 'Demo Data' });
  await demoData.getByRole('combobox', { name: 'Filter by reason' }).selectOption('fear_of_failure');
  await demoData.getByRole('combobox', { name: 'Sort demo tasks' }).selectOption('oldest');
  await expect
    .poll(() => captured.searches.at(-1))
    .toBe('?reason=fear_of_failure&sort=oldest');
  await expect(demoData.getByRole('listitem')).toHaveCount(13);
});

test('sends the active locale with title_az sorting in Ukrainian', async ({ page }) => {
  const captured = await stubDemo(page);
  await page.goto('/');

  await page.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'UA' }).click();
  await expect.poll(() => captured.searches.at(-1)).toBe('');

  const demoData = page.getByRole('region', { name: 'Приклади' });
  await demoData
    .getByRole('combobox', { name: 'Сортувати приклади' })
    .selectOption('title_az');
  await expect.poll(() => captured.searches.at(-1)).toBe('?sort=title_az&locale=ua');
  await expect(demoData.getByText('Почати підготовку до іспиту з математики')).toBeVisible();
});

test('sends only Demo Data parameters and keeps personal data local', async ({ page }) => {
  const captured = await stubDemo(page);
  await page.goto('/');
  await page.evaluate(
    ({ entriesKey, attemptsKey }) => {
      localStorage.setItem(
        entriesKey,
        JSON.stringify([
          {
            id: '8f14e45f-ea0a-4b1f-8e63-14b2a6d05e55',
            taskDescription: 'Private report',
            procrastinationReason: 'tiredness',
            recordedAt: '2026-11-25T12:00:00.000Z',
            ownerId: 'public_demo',
          },
        ]),
      );
      localStorage.setItem(
        attemptsKey,
        JSON.stringify([
          {
            id: '2f2504e0-4f89-41d3-9a0c-0305e82c3399',
            entryId: '8f14e45f-ea0a-4b1f-8e63-14b2a6d05e55',
            strategyCode: 'take_short_restorative_break',
            feedback: 'helped',
            feedbackRecordedAt: '2026-11-25T12:34:00.000Z',
          },
        ]),
      );
    },
    { entriesKey: ENTRIES_KEY, attemptsKey: ATTEMPTS_KEY },
  );
  await page.reload();

  const demoData = page.getByRole('region', { name: 'Demo Data' });
  await demoData.getByRole('searchbox', { name: 'Search demo tasks' }).fill('start');
  await demoData
    .getByRole('combobox', { name: 'Filter by reason' })
    .selectOption('not_knowing_where_to_start');
  await demoData.getByRole('combobox', { name: 'Sort demo tasks' }).selectOption('oldest');

  await expect
    .poll(() => captured.searches.at(-1))
    .toBe('?q=start&reason=not_knowing_where_to_start&sort=oldest');
  expect(captured.searches.at(-1)).not.toContain('Private');
  expect(captured.methods.at(-1)).toBe('GET');
  expect(captured.bodies.at(-1)).toBeNull();
  await expect(
    page.getByRole('region', { name: 'My entries' }).getByText('Private report'),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Basic Insights' }).getByText('Tiredness 1'),
  ).toBeVisible();
});

test('shows the localized no-results state and clears all filters', async ({ page }) => {
  const captured = await stubDemo(page, { filter: () => [] });
  await page.goto('/');

  const demoData = page.getByRole('region', { name: 'Demo Data' });
  await demoData.getByRole('searchbox', { name: 'Search demo tasks' }).fill('nothing matches');
  await expect(demoData.getByText('No demo entries match your search.')).toBeVisible();

  await demoData.getByRole('button', { name: 'Clear filters' }).click();
  await expect(demoData.getByRole('searchbox', { name: 'Search demo tasks' })).toHaveValue('');
  await expect.poll(() => captured.searches.at(-1)).toBe('');
});

test('shows the Demo Data error state without affecting personal entries', async ({ page }) => {
  await stubDemo(page, { status: 400 });
  await page.goto('/');

  const demoData = page.getByRole('region', { name: 'Demo Data' });
  await expect(
    demoData.getByText('Could not load Demo Data. Your entries are still available.'),
  ).toBeVisible();

  const myEntries = page.getByRole('region', { name: 'My entries' });
  await myEntries.getByRole('textbox', { name: 'Task Description' }).fill('Finish the report');
  await myEntries
    .getByRole('combobox', { name: 'Procrastination Reason' })
    .selectOption('fear_of_failure');
  await myEntries.getByRole('button', { name: 'Record entry' }).click();
  await expect(myEntries.getByText('Finish the report')).toBeVisible();
});

test('fits both test viewports with Explorer controls visible', async ({ page }) => {
  await stubDemo(page);
  await page.goto('/');

  for (const viewport of [
    { width: 360, height: 640 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(
      page.getByRole('region', { name: 'Demo Data' }).getByRole('searchbox', {
        name: 'Search demo tasks',
      }),
    ).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow, `horizontal overflow at ${viewport.width}px`).toBe(false);
  }
});
