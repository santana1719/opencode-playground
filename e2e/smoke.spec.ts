import { expect, test } from '@playwright/test';

test('the frontend loads and the version endpoint still works', async ({ page, request }) => {
  // Ask the API for its version through the Vite proxy, exactly like the browser does.
  const apiResponse = await request.get('/api/version');
  expect(apiResponse.ok()).toBe(true);
  const { name, version } = (await apiResponse.json()) as { name: string; version: string };
  expect(name).toBeTruthy();
  expect(version).toBeTruthy();

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Understand what keeps you from starting');
  await expect(page.getByRole('region', { name: 'My entries' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Demo Data' })).toBeVisible();
});
