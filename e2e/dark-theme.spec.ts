import { expect, test, type Locator, type Page } from '@playwright/test';

const ENTRIES_KEY = 'unstuck.personalEntries.v1';
const ATTEMPTS_KEY = 'unstuck.strategyAttempts.v1';
const THEME_KEY = 'unstuck.theme.v1';
const LOCALE_KEY = 'unstuck.locale.v1';

const personalEntries = [
  {
    id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
    taskDescription: 'Finish the report',
    procrastinationReason: 'low_motivation',
    recordedAt: '2026-11-25T12:00:00.000Z',
    ownerId: 'public_demo',
  },
  {
    id: '3f2504e0-4f89-41d3-9a0c-0305e82c3302',
    taskDescription: 'Prepare for the exam',
    procrastinationReason: 'fear_of_failure',
    recordedAt: '2026-11-25T12:00:00.000Z',
    ownerId: 'public_demo',
  },
] as const;

const savedAttempt = {
  id: '8f14e45f-ea0a-4b1f-8e63-14b2a6d05e55',
  entryId: personalEntries[1].id,
  strategyCode: 'write_imperfect_first_draft',
  feedback: 'partially_helped',
  feedbackRecordedAt: '2026-11-25T12:34:00.000Z',
} as const;

const demoEntries = [
  {
    id: '3f2504e0-4f89-41d3-9a0c-0305e82c3309',
    taskDescription: 'Clean my apartment',
    procrastinationReason: 'low_motivation',
    recordedAt: '2026-11-14T00:00:00.000Z',
    ownerId: 'public_demo',
  },
] as const;

function luminance(rgb: readonly [number, number, number]): number {
  const channels = rgb.map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(
  foreground: readonly [number, number, number],
  background: readonly [number, number, number] = [15, 23, 42],
): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

async function expectAaText(locator: Locator): Promise<void> {
  // Tailwind 4 returns oklch/oklab colors; canvas converts them to sRGB.
  const rgb = await locator.evaluate((element): [number, number, number] => {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    context.fillStyle = getComputedStyle(element).color;
    context.fillRect(0, 0, 1, 1);
    const data = context.getImageData(0, 0, 1, 1).data;
    return [data[0], data[1], data[2]];
  });
  const ratio = contrastRatio(rgb);
  expect(ratio, `${await locator.innerText()} has contrast ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
}

async function indicatorStyles(card: Locator) {
  return card.locator('label > span[aria-hidden="true"]').evaluateAll((spans) =>
    spans.map((span) => {
      const style = getComputedStyle(span);
      const dot = getComputedStyle(span, '::after');
      return {
        background: style.backgroundColor,
        border: style.borderColor,
        afterContent: dot.content,
        afterBackground: dot.backgroundColor,
      };
    }),
  );
}

async function prepareDarkSession(page: Page, locale: 'en' | 'ua' = 'ua'): Promise<void> {
  await page.goto('/');
  await page.unrouteAll();
  await page.evaluate(
    (config) => {
      localStorage.clear();
      localStorage.setItem(config.themeKey, 'dark');
      localStorage.setItem(config.localeKey, config.locale);
      localStorage.setItem(config.entriesKey, JSON.stringify(config.entries));
      localStorage.setItem(config.attemptsKey, JSON.stringify([config.attempt]));
    },
    {
      themeKey: THEME_KEY,
      localeKey: LOCALE_KEY,
      entriesKey: ENTRIES_KEY,
      attemptsKey: ATTEMPTS_KEY,
      locale,
      entries: personalEntries,
      attempt: savedAttempt,
    },
  );
  await page.route('**/api/demo/entries', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ entries: demoEntries }),
    }),
  );
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.locator('html')).toHaveAttribute(
    'lang',
    locale === 'ua' ? 'uk' : 'en',
  );
}

test('dark accents, badges and feedback labels meet AA contrast', async ({ page }) => {
  await prepareDarkSession(page);

  await expectAaText(page.getByText('Почніть із причини', { exact: true }));

  const myEntries = page.getByRole('region', { name: 'Мої записи' });
  const demoData = page.getByRole('region', { name: 'Приклади' });
  await expectAaText(myEntries.getByText('Низька мотивація', { exact: true }).first());
  await expectAaText(
    demoData.getByRole('listitem').getByText('Низька мотивація', { exact: true }),
  );

  const interactiveCard = myEntries.locator('article').filter({ hasText: 'Finish the report' });
  await interactiveCard.getByRole('button', { name: 'Отримати стратегію' }).click();

  const partialLabel = interactiveCard.locator('label[for^="feedback-partially_helped-"]');
  const helpedLabel = interactiveCard.locator('label[for^="feedback-helped-"]');
  const unselectedBorder = await partialLabel.evaluate(
    (element) => getComputedStyle(element).borderColor,
  );
  await interactiveCard
    .getByRole('radio', { name: 'Частково допомогло', exact: true })
    .check();
  await expect(
    interactiveCard.getByRole('radio', { name: 'Частково допомогло', exact: true }),
  ).toBeChecked();
  const selectedBorder = await partialLabel.evaluate(
    (element) => getComputedStyle(element).borderColor,
  );

  expect(selectedBorder).not.toBe(unselectedBorder);
  await expectAaText(partialLabel);
  await expectAaText(helpedLabel);

  await interactiveCard.getByRole('button', { name: 'Зберегти відгук' }).click();
  await expect(interactiveCard.getByRole('button', { name: 'Зберегти відгук' })).toHaveCount(0);
  for (const radio of await interactiveCard.getByRole('radio').all()) {
    await expect(radio).toBeDisabled();
  }
  await expectAaText(partialLabel);
  await expectAaText(helpedLabel);

  const savedCard = myEntries.locator('article').filter({ hasText: 'Prepare for the exam' });
  await expect(savedCard.getByRole('radio', { name: 'Частково допомогло', exact: true })).toBeChecked();
  for (const radio of await savedCard.getByRole('radio').all()) {
    await expect(radio).toBeDisabled();
  }
  await expectAaText(savedCard.locator('label[for^="feedback-partially_helped-"]'));
  await expectAaText(savedCard.locator('label[for^="feedback-not_helped-"]'));

  const bar = page.getByRole('img', { name: /Низька мотивація/ }).locator('div').first();
  const backgroundImage = await bar.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(backgroundImage).not.toBe('none');

  const languageButton = page
    .getByRole('group', { name: 'Мова' })
    .getByRole('button', { name: 'UA' });
  const themeButton = page
    .getByRole('group', { name: 'Тема' })
    .getByRole('button', { name: 'Темна тема' });
  const languageBox = await languageButton.boundingBox();
  const themeBox = await themeButton.boundingBox();
  expect(languageBox?.height).toBeCloseTo(themeBox?.height ?? 0, 0);
  expect(languageBox?.width).toBeCloseTo(themeBox?.width ?? 0, 0);
});

test('custom feedback indicators and compact switchers use the applied styles', async ({
  page,
}) => {
  await prepareDarkSession(page);

  const card = page
    .getByRole('region', { name: 'Мої записи' })
    .locator('article')
    .filter({ hasText: 'Finish the report' });
  await card.getByRole('button', { name: 'Отримати стратегію' }).click();

  const radios = card.locator('input[type="radio"]');
  const nativeInputs = await radios.evaluateAll((nodes) =>
    nodes.map((node) => {
      const style = getComputedStyle(node);
      return {
        appearance: style.appearance,
        background: style.backgroundColor,
        disabled: (node as HTMLInputElement).disabled,
      };
    }),
  );
  for (const input of nativeInputs) {
    expect(input.appearance).toBe('none');
    expect(input.background).toBe('rgba(0, 0, 0, 0)');
    expect(input.disabled).toBe(false);
  }

  const beforeSubmit = await indicatorStyles(card);
  expect(beforeSubmit).toHaveLength(3);
  for (const indicator of beforeSubmit) {
    expect(indicator.background).toBe('rgba(0, 0, 0, 0)');
    expect(indicator.afterContent).toBe('none');
  }

  await card.getByRole('radio', { name: 'Частково допомогло', exact: true }).check();
  await expect(
    card.getByRole('radio', { name: 'Частково допомогло', exact: true }),
  ).toBeChecked();
  const selected = await indicatorStyles(card);
  expect(selected[1].border).not.toBe(selected[0].border);
  expect(selected[1].afterContent).not.toBe('none');
  expect(selected[1].afterBackground).not.toBe('rgba(0, 0, 0, 0)');

  await card.getByRole('button', { name: 'Зберегти відгук' }).click();
  for (const radio of await radios.all()) {
    await expect(radio).toBeDisabled();
  }
  const afterSubmit = await indicatorStyles(card);
  expect(afterSubmit[1].afterContent).not.toBe('none');
  for (const indicator of afterSubmit) {
    expect(indicator.background).toBe('rgba(0, 0, 0, 0)');
  }
  await expectAaText(card.locator('label[for^="feedback-not_helped-"]'));

  for (const name of ['Мова', 'Тема']) {
    const group = page.getByRole('group', { name });
    const box = await group.boundingBox();
    expect(box?.width).toBe(92);
    expect(box?.height).toBe(34);
    expect(await group.evaluate((element) => getComputedStyle(element).padding)).toBe('3px');
    const radius = await group.evaluate((element) =>
      parseFloat(getComputedStyle(element).borderTopLeftRadius),
    );
    expect(radius).toBeGreaterThanOrEqual(17);
    const options = await group.locator('button').evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      }),
    );
    expect(options[0]).toEqual(options[1]);
    expect(options[0].height).toBe(26);
  }

  const iconSizes = await page
    .getByRole('group', { name: 'Тема' })
    .locator('svg')
    .evaluateAll((nodes) =>
      nodes.map((svg) => {
        const rect = svg.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      }),
    );
  expect(iconSizes).toEqual([
    { width: 16, height: 16 },
    { width: 16, height: 16 },
  ]);

  const surfaces = await page.evaluate(() => {
    const heading = Array.from(document.querySelectorAll('h3')).find(
      (element) => element.textContent?.trim() === 'Новий запис',
    );
    const panel = heading?.parentElement?.parentElement;
    if (!panel) throw new Error('New entry panel not found');
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    const toRgb = (color: string): [number, number, number] => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const data = context.getImageData(0, 0, 1, 1).data;
      return [data[0], data[1], data[2]];
    };
    const luminanceOf = ([r, g, b]: [number, number, number]): number => {
      const channels = [r, g, b].map((channel) => {
        const value = channel / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const panelColor = getComputedStyle(panel).backgroundColor;
    const bodyColor = getComputedStyle(document.body).backgroundColor;
    return {
      panelColor,
      bodyColor,
      panelLuminance: luminanceOf(toRgb(panelColor)),
      bodyLuminance: luminanceOf(toRgb(bodyColor)),
    };
  });
  expect(surfaces.panelLuminance).toBeGreaterThan(surfaces.bodyLuminance + 0.01);
});

test('dark loading skeletons are visible', async ({ page }) => {
  await page.goto('/');
  await page.unrouteAll();
  await page.evaluate((themeKey) => {
    localStorage.clear();
    localStorage.setItem(themeKey, 'dark');
  }, THEME_KEY);
  await page.route('**/api/demo/entries', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ entries: demoEntries }),
    });
  });
  await page.reload();

  const skeleton = page.locator('[aria-hidden="true"] > div.animate-pulse').first();
  await expect(skeleton).toBeVisible();
  const backgroundColor = await skeleton.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  expect(backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(backgroundColor).not.toBe('transparent');
});

test('hero and controls fit both themes and languages without horizontal scrolling', async ({
  page,
}) => {
  for (const theme of ['dark', 'light'] as const) {
    for (const locale of ['en', 'ua'] as const) {
      await page.goto('/');
      await page.unrouteAll();
      await page.evaluate(
        (config) => {
          localStorage.clear();
          localStorage.setItem(config.themeKey, config.theme);
          localStorage.setItem(config.localeKey, config.locale);
          localStorage.setItem(config.entriesKey, JSON.stringify(config.entries));
        },
        {
          themeKey: THEME_KEY,
          localeKey: LOCALE_KEY,
          entriesKey: ENTRIES_KEY,
          theme,
          locale,
          entries: personalEntries,
        },
      );
      await page.route('**/api/demo/entries', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ entries: demoEntries }),
        }),
      );
      await page.reload();

      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `${theme}/${locale}/${width}px horizontal overflow`).toBe(false);

        const heading = page.getByRole('heading', { level: 1 });
        const clipped = await heading.evaluate(
          (element) => element.scrollWidth > element.clientWidth + 1,
        );
        expect(clipped, `${theme}/${locale}/${width}px clipped hero`).toBe(false);
      }
    }
  }
});
