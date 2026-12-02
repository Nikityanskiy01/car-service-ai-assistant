import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: /manager-schedule\.spec\.js/,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.SCHEDULE_BASE_URL || 'http://127.0.0.1:8080',
    trace: 'off',
    ...devices['Desktop Chrome'],
  },
});
