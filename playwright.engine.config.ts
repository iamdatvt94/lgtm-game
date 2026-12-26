import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4318';
const vite = 'pnpm exec vite';
const config = '--config tests/engine/vite.config.ts';

export default defineConfig({
  testDir: 'tests/engine',
  forbidOnly: !!process.env.CI,
  // Some tests measure time.
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome',
    baseURL: url,
  },
  webServer: {
    command: `${vite} build ${config} && ${vite} preview ${config} --port 4318 --strictPort`,
    url,
    reuseExistingServer: false,
  },
});
