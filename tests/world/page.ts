import { expect, test as base, type Page } from '@playwright/test';

export { expect };

/** Fails on uncaught errors, shader warnings, policy violations and requests to other sites. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        // Tests read pixels back, and some drivers call that slow.
        if (/GPU stall due to ReadPixels/.test(message.text())) return;
        if (['error', 'warning'].includes(message.type())) problems.push(message.text());
      });
      page.on('request', (request) => {
        if (new URL(request.url()).hostname !== 'localhost') problems.push(request.url());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export async function open(page: Page, size: 'strip' | 'panel' = 'strip'): Promise<void> {
  await page.goto(`?bare&size=${size}`);
  await page.waitForFunction(() => window.preview);
}
