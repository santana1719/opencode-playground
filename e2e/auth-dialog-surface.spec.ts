import { expect, test } from '@playwright/test';

for (const colorScheme of ['light', 'dark'] as const) {
  for (const width of [360, 1280]) {
    test(`auth dialog surface is opaque in ${colorScheme} at ${width}px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width, height: width === 360 ? 640 : 800 });
      await page.goto('/');
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Sign in to your account' });
      await expect(dialog.getByLabel('Email')).toBeVisible();
      await expect(dialog.getByLabel('Password')).toBeVisible();
      const { surfaceAlpha, backdropAlpha, left, right } = await dialog.evaluate(element => {
        const context = document.createElement('canvas').getContext('2d')!;
        function alpha(color: string) {
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          return context.getImageData(0, 0, 1, 1).data[3];
        }
        const { left, right } = element.getBoundingClientRect();
        return {
          surfaceAlpha: alpha(getComputedStyle(element).backgroundColor),
          backdropAlpha: alpha(getComputedStyle(element, '::backdrop').backgroundColor),
          left, right,
        };
      });
      expect(surfaceAlpha).toBe(255);
      expect(backdropAlpha).toBeGreaterThanOrEqual(200);
      expect(left).toBeGreaterThan(0);
      expect(right).toBeLessThan(width);
    });
  }
}
