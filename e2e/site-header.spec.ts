import { expect, test } from '@playwright/test';

for (const account of [false, true]) {
  test(`header stays aligned in EN and UA (${account ? 'account' : 'guest'})`, async ({ page }) => {
    await page.route('**/api/auth/get-session', route => route.fulfill({ json: account
      ? { session: {}, user: { id: 'account', email: 'reader@example.test' } }
      : null }));
    await page.route('**/api/personal/entries', route => route.fulfill({ json: { entries: [], attempts: [] } }));
    await page.goto('/');
    const header = page.getByRole('banner');
    const locale = (name: string) => header.getByRole('button', { name, exact: true });
    const authButton = header.getByRole('button', { name: account ? /^(Sign out|Вийти)$/ : /^(Sign up|Зареєструватися)$/ });
    await expect(authButton).toBeVisible();
    const logo = header.getByRole('link', { name: /UNSTUCK/ });
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 640 });
      const boxes = () => Promise.all([logo, locale('EN'), locale('UA'), authButton].map(el => el.boundingBox()));
      const before = await boxes();
      await locale('UA').click();
      await expect(locale('UA')).toHaveAttribute('aria-pressed', 'true');
      expect(await boxes()).toEqual(before);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await locale('EN').click();
    }
    const draft = page.getByLabel('Task Description');
    await draft.fill('Keep this unsaved draft');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    // Activate the link without Playwright scrolling it into view first.
    await logo.evaluate(element => (element as HTMLAnchorElement).click());
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(draft).toHaveValue('Keep this unsaved draft');
  });
}
