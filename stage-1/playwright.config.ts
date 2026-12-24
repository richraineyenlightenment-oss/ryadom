import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  testMatch: '*.e2e.ts',
  workers: 3,
  timeout: 40_000,
  expect: { timeout: 8000 },
  // Берём установленный Chrome, чтобы не скачивать отдельный браузер.
  use: { channel: process.env.PW_CHANNEL ?? 'chrome', trace: 'retain-on-failure' },
});
