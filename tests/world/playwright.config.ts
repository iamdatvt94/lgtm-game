import { defineConfig, devices } from '@playwright/test';

/** Tests the 3D company on its development-only page, which the production build leaves out. */
const url = 'http://localhost:4319/world.html';

export default defineConfig({
  testDir: '.',
  outputDir: '../../test-results/world',
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome',
    baseURL: url,
  },
  projects: [
    { name: 'gpu', testIgnore: 'same-picture.spec.ts' },
    {
      name: 'software',
      testMatch: 'same-picture.spec.ts',
      use: {
        launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
      },
    },
  ],
  webServer: {
    command: 'pnpm exec vite --port 4319 --strictPort',
    cwd: '../..',
    url,
    reuseExistingServer: false,
  },
});
