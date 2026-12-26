import { defineConfig, devices } from '@playwright/test';

/** Tests the 3D company on its development-only page, which the production build leaves out. */
const url = 'http://localhost:4319/world.html';

const software = {
  launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
};

export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/world',
  forbidOnly: !!process.env.CI,
  // Software rendering takes every core, and some tests count frames against the clock.
  workers: process.env.CI ? 1 : 2,
  timeout: process.env.CI ? 120_000 : 30_000,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome',
    baseURL: url,
  },
  projects: [
    // The CI runner has no GPU, and Chrome no longer falls back to software by itself.
    { name: 'gpu', testIgnore: 'same-picture.spec.ts', use: process.env.CI ? software : {} },
    { name: 'software', testMatch: 'same-picture.spec.ts', use: software },
  ],
  webServer: {
    command: 'pnpm exec vite --port 4319 --strictPort',
    cwd: '../..',
    url,
    reuseExistingServer: false,
  },
});
