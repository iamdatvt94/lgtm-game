import { defineConfig, devices } from '@playwright/test';

/** Tests the game with made-up languages, on a build of its own. */
const url = 'http://localhost:4361';
const vite = 'pnpm exec vite';
const config = '--config tests/languages/vite.config.ts';

export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/languages',
  forbidOnly: !!process.env.CI,
  workers: 2,
  fullyParallel: true,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome',
    baseURL: url,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `${vite} build ${config} && ${vite} preview ${config} --port 4361 --strictPort`,
    cwd: '../..',
    url,
    reuseExistingServer: false,
  },
});
