import { defineConfig, devices } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const isCI = Boolean(process.env.CI);

// Same defaults and environment variables as apps/api and apps/web/vite.config.ts.
const apiPort = Number(process.env.API_PORT) || 3001;
const webPort = Number(process.env.WEB_PORT) || 5173;
// Workers inherit the runner's inbox. It is removed by globalTeardown.
const inbox = process.env.UNSTUCK_TEST_INBOX ??= mkdtempSync(join(tmpdir(), 'unstuck-mail-'));

// https://playwright.dev/docs/test-configuration
export default defineConfig({
  testDir: './e2e',
  globalTeardown: './e2e/teardown.ts',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${webPort}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Playwright starts both apps before the tests and stops them afterwards.
  // Locally, servers that are already running (for example from `npm run dev`) are reused.
  webServer: [
    {
      command: 'node e2e/test-api.ts',
      env: { NODE_ENV: 'test', UNSTUCK_TEST_INBOX: inbox },
      url: `http://localhost:${apiPort}/api/version`,
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev -w apps/web',
      url: `http://localhost:${webPort}`,
      reuseExistingServer: false,
    },
  ],
});
