import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4317';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  // Without a graphics card, company.spec.ts draws on the processor and starves a second worker.
  workers: process.env.CI ? 1 : 2,
  // Playing a whole shift takes about 15 seconds, because buttons lock briefly on every screen.
  timeout: 60_000,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    // Uses the installed Chrome. CI can set PLAYWRIGHT_CHANNEL=chromium after `playwright install`.
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome',
    baseURL: url,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm build && pnpm preview --port 4317 --strictPort',
    url,
    // Never test a stale build left running in another terminal.
    reuseExistingServer: false,
  },
});
