import { expect, type Page } from '@playwright/test';
import { LOG_KEY } from '../../src/game/logStorage';
import { dailyQueue, shiftNumber } from '../../src/game/queue';
import { puzzles } from '../../src/puzzles';
import { button, finishShift, nextButton, onDesk, startShift, test, title } from './helpers';

const bugs = puzzles.filter(({ verdict }) => verdict === 'bug');
const tonight = dailyQueue(puzzles, shiftNumber(new Date()));
const VISIT = 'Visit your bug museum';
const files = '**/museum-*.js';

/** The first `count` bugs are in the log, one per shift. */
const withBugs = (page: Page, count: number) =>
  page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [
      LOG_KEY,
      JSON.stringify({
        version: 1,
        seed: 7,
        entries: bugs.slice(0, count).map(({ id, breakingInput }, index) => ({
          shift: index + 1,
          id,
          outcome: 'caught',
          misses: 0,
          delta: 20_000,
          input: breakingInput,
        })),
      }),
    ],
  );

const exhibits = (page: Page) => page.locator('.exhibit');

async function expectMuseum(page: Page) {
  await expect(page.locator('.museum')).toBeVisible();
  await expect(title(page)).toHaveText('Your bug museum');
  await expect(title(page)).toBeFocused();
}

test('opens from the intro by keyboard, and leads back to the same button', async ({ page }) => {
  await withBugs(page, 1);
  await page.goto('/');
  await button(page, VISIT).focus();
  await page.keyboard.press('Enter');
  await expectMuseum(page);
  await expect(exhibits(page)).toHaveCount(1);
  await expect(page.getByRole('region', { name: 'Your company' })).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Back to the start')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button(page, VISIT)).toBeFocused();
  await expect(page.getByRole('region', { name: 'Your company' })).toBeVisible();
});

test('the empty museum starts the shift', async ({ page }) => {
  await page.goto('/');
  await button(page, VISIT).click();
  await expectMuseum(page);
  await expect(exhibits(page)).toHaveCount(0);
  await button(page, 'Start a shift').click();
  await expect(title(page)).toHaveText(tonight[0]!.title);
  await expect(title(page)).toBeFocused();
});

for (const isBlocked of [false, true]) {
  const when = isBlocked ? ', also when storage is blocked' : '';
  test(`the bugs of a shift hang after its report, and not before${when}`, async ({ page }) => {
    if (isBlocked)
      await page.addInitScript(() => {
        Storage.prototype.setItem = () => {
          throw new Error('Blocked.');
        };
      });
    await startShift(page);
    await finishShift(page, () => expect(button(page, VISIT)).toHaveCount(0));
    await button(page, VISIT).click();
    await expectMuseum(page);
    await expect(exhibits(page)).toHaveCount(
      tonight.filter(({ verdict }) => verdict === 'bug').length,
    );
    await expect(button(page, 'Start a shift')).toHaveCount(0);
    await button(page, 'Back to the report').click();
    await expect(button(page, 'Copy result')).toBeVisible();
    await expect(button(page, VISIT)).toBeFocused();
  });
}

test('closes when another tab starts the shift, and stays closed', async ({ page, context }) => {
  await withBugs(page, 1);
  await page.goto('/');
  await button(page, VISIT).click();
  await expectMuseum(page);
  const other = await context.newPage();
  await startShift(other);
  await expect(title(page)).toHaveText(tonight[0]!.title);
  await finishShift(page);
  await expect(button(page, 'Copy result')).toBeVisible();
});

test('practice does not open the museum while another tab plays the next shift', async ({
  page,
  context,
}) => {
  test.setTimeout(150_000);
  await context.clock.install({ time: '2027-01-05T23:50:00Z' });
  await startShift(page);
  await finishShift(page);
  await button(page, 'Practice in random order').click();
  await finishShift(page);
  await button(page, VISIT).click();
  await expectMuseum(page);

  await context.clock.setSystemTime('2027-01-06T00:10:00Z');
  const other = await context.newPage();
  await startShift(other);
  // The open museum closes, and the report of the practice shift has no button to open it again.
  await expect(button(page, 'Practice again')).toBeVisible();
  await expect(title(page)).toBeFocused();
  await expect(button(page, VISIT)).toHaveCount(0);
  await expect(page.locator('.museum')).toHaveCount(0);

  await finishShift(other);
  await expect(button(other, VISIT)).toBeVisible();
  await expect(button(page, VISIT)).toBeVisible();
  await expect(page.locator('.museum')).toHaveCount(0);
});

test('the focus goes to the heading when another tab takes the button away', async ({
  page,
  context,
}) => {
  await context.clock.install({ time: '2027-01-05T23:50:00Z' });
  const approveAll = async () => {
    while (await page.locator('.desk').count()) {
      await button(page, 'Approve').click();
      await nextButton(page).click();
    }
  };
  await startShift(page);
  await approveAll();
  await button(page, 'Practice in random order').click();
  await approveAll();
  await page.setViewportSize({ width: 360, height: 740 });
  await button(page, VISIT).focus();

  await context.clock.setSystemTime('2027-01-06T00:10:00Z');
  await startShift(await context.newPage());
  await expect(button(page, VISIT)).toHaveCount(0);
  await expect(title(page)).toBeFocused();
  await expect(title(page)).toBeInViewport({ ratio: 1 });
});

test('leaving stops the sandbox of the museum', async ({ page }) => {
  await withBugs(page, 1);
  await page.goto('/');
  // Other parts have no sandbox before the first request.
  expect(page.workers()).toHaveLength(0);
  await button(page, VISIT).click();
  await expect.poll(() => page.workers().length).toBe(1);
  await button(page, 'Back to the start').click();
  await expect.poll(() => page.workers().length).toBe(0);
});

test('without its file the game says so and goes on', async ({ page, problems }) => {
  await page.route(files, (route) => route.abort());
  await page.goto('/');
  await button(page, VISIT).click();
  await expect(page.getByRole('status')).toContainText('The museum did not load.');
  await expect(title(page)).toBeFocused();
  await button(page, 'Back to the start').click();
  await expect(button(page, VISIT)).toBeFocused();

  // The next visit asks for the file again.
  await page.unroute(files);
  await button(page, VISIT).click();
  await expectMuseum(page);
  await button(page, 'Start a shift').click();
  await onDesk(page);
  // The browser reports the file that did not come. Nothing else may go wrong.
  expect(problems.splice(0).filter((problem) => !/ERR_FAILED/.test(problem))).toEqual([]);
});

test('a file that is late opens the museum when it comes', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(files, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/');
  await button(page, VISIT).click();
  await expect(title(page)).toBeFocused();
  await expect(page.getByRole('status')).toContainText('The museum did not load.');
  release();
  await expectMuseum(page);
});

test('a museum that breaks takes only itself away', async ({ page }) => {
  await page.route(files, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `export const css = ''; export const Museum = () => { throw new Error('Broken.'); };`,
    }),
  );
  await page.goto('/');
  await button(page, VISIT).click();
  await expect(page.getByRole('status')).toContainText('The museum did not load.');
  await button(page, 'Back to the start').click();
  await button(page, 'Start the shift').click();
  await expect(title(page)).toHaveText(tonight[0]!.title);
});

for (const [width, size] of [
  [1280, '100%'],
  [360, '100%'],
  [360, '200%'],
] as const) {
  test(`many bugs fit ${width} px with text at ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await withBugs(page, bugs.length);
    await page.goto('/');
    await page.evaluate((text) => (document.documentElement.style.fontSize = text), size);
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);
    await button(page, VISIT).click();
    await expect(exhibits(page)).toHaveCount(bugs.length);
    await exhibits(page).last().getByRole('button').click();
    await expect(page.locator('.label')).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);
    // From the end of a long page back to the button.
    await button(page, 'Back to the start').click();
    await expect(button(page, VISIT)).toBeInViewport();
  });
}
