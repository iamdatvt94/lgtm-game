import { defineConfig, devices } from '@playwright/test';

/** Tests the bug museum on its own page, which the game leaves out. */
const url = 'http://localhost:4351/museum.html';
const vite = 'pnpm exec vite';
const config = '--config tests/museum/vite.config.ts';

export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/museum',
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome',
    baseURL: url,
  },
  webServer: {
    command: `${vite} build ${config} && ${vite} preview ${config} --port 4351 --strictPort`,
    cwd: '../..',
    url,
    reuseExistingServer: false,
  },
});
