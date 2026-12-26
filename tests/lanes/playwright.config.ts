import { defineConfig, devices } from '@playwright/test';

/** Tests the drawing of the input and the lanes on their own page, which the game leaves out. */
const url = 'http://localhost:4341/lanes.html';
const vite = 'pnpm exec vite';
const config = '--config tests/lanes/vite.config.ts';

export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/lanes',
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome',
    baseURL: url,
  },
  webServer: {
    command: `${vite} build ${config} && ${vite} preview ${config} --port 4341 --strictPort`,
    cwd: '../..',
    url,
    reuseExistingServer: false,
  },
});
