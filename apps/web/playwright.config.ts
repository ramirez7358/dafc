import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests', workers: 1, timeout: 180000,
  expect: { timeout: 20000 },
  use: { baseURL: 'http://127.0.0.1:15173', headless: true, ignoreHTTPSErrors: true, actionTimeout: 20000, timezoneId: 'UTC', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  reporter: [['list']],
});
