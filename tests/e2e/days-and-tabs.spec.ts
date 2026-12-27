import { expect, type Page } from '@playwright/test';
import {
  button,
  decideCorrectly,
  expectBalance,
  finishShift,
  nextButton,
  startShift,
  test,
  title,
  withoutWebGL,
} from './helpers';

// Whole shifts in several tabs take minutes when 3D is drawn without a graphics card.
test.beforeEach(({ context }) => withoutWebGL(context));

test('two tabs share one shift', async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto('/');
  await startShift(page);
  await expect(title(other)).toHaveText(await title(page).innerText());

  const balance = 250_000 + (await decideCorrectly(other));
  await expectBalance(page, balance);
  await nextButton(page).click();
  await expect(other.getByText('Request 2 of')).toBeVisible();

  await finishShift(other);
  await expect(button(page, 'Copy result')).toBeVisible();
  const report = await page.locator('.change').innerText();
  await page.reload();
  await expect(page.locator('.change')).toHaveText(report, { useInnerText: true });
});

test('a tab that missed the news does not undo a finished shift', async ({ page, context }) => {
  // A tab restored from the back/forward cache or slept by the browser gets no storage event.
  await page.addInitScript(() =>
    addEventListener('storage', (event) => event.stopImmediatePropagation(), true),
  );
  await startShift(page);
  const other = await context.newPage();
  await other.goto('/');
  await finishShift(other);
  const report = await other.locator('.change').innerText();

  await button(page, 'Block, no proof').click();
  await expect(page.locator('.report .change')).toHaveText(report, { useInnerText: true });
  await other.reload();
  await expect(other.locator('.change')).toHaveText(report, { useInnerText: true });
});

test.describe('midnight UTC', () => {
  test.beforeEach(({ page }) => page.clock.install({ time: '2027-01-05T23:50:00Z' }));

  const passMidnight = async (page: Page) => {
    await page.clock.setSystemTime('2027-01-06T00:10:00Z');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  };

  test('an unstarted shift becomes the new one', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Night shift 10')).toBeVisible();
    await page.clock.setSystemTime('2027-01-06T00:10:00Z');
    await button(page, 'Start the shift').click();
    await expect(page.getByText('Shift 11', { exact: true })).toBeVisible();
  });

  test('a finished shift makes way for the new one', async ({ page }) => {
    await startShift(page);
    await finishShift(page);
    await expect(page.getByText('Shift 10 report')).toBeVisible();
    await passMidnight(page);
    await expect(page.getByText('Night shift 11')).toBeVisible();
    await button(page, 'Start the shift').click();
    await expect(page.getByText('Shift 11', { exact: true })).toBeVisible();
  });

  test('an ongoing shift keeps its number, also after a reload', async ({ page }) => {
    await startShift(page);
    await decideCorrectly(page);
    await passMidnight(page);
    await expect(page.getByText('Shift 10', { exact: true })).toBeVisible();
    await page.reload();
    await nextButton(page).click();
    await expect(page.getByText('Shift 10', { exact: true })).toBeVisible();
    await finishShift(page);
    await expect(page.getByText('Shift 10 report')).toBeVisible();
  });
});

test.describe('a clock that was wrong', () => {
  // The clock is five months ahead, so the shift has number 157. Set right, the clock gives 11.
  test.beforeEach(({ page }) => page.clock.install({ time: '2027-06-01T12:00:00Z' }));

  test("a report from the future makes way for today's shift", async ({ page }) => {
    await startShift(page);
    await finishShift(page);
    await expect(page.getByText('Shift 157 report')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Shift 157 report')).toBeVisible();

    await page.clock.setSystemTime('2027-01-06T12:00:00Z');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByText('Night shift 11')).toBeVisible();
    await page.reload();
    await button(page, 'Start the shift').click();
    await expect(page.getByText('Shift 11', { exact: true })).toBeVisible();
  });
});

test.describe('a clock that goes back and is set right', () => {
  test.beforeEach(({ page }) => page.clock.install({ time: '2027-01-06T12:00:00Z' }));

  const setClock = async (page: Page, time: string) => {
    await page.clock.setSystemTime(time);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  };
  const kept = (page: Page) => page.evaluate(() => localStorage.getItem('lgtm.daily.kept'));

  for (const [how, playWrongDay] of [
    ['half played', (page: Page) => decideCorrectly(page)],
    ['finished', (page: Page) => finishShift(page)],
  ] as const) {
    test(`the real shift comes back in an open tab: wrong day ${how}`, async ({ page }) => {
      await startShift(page);
      const balance = 250_000 + (await decideCorrectly(page));
      await nextButton(page).click();
      const real = await title(page).innerText();

      await setClock(page, '2027-01-03T12:00:00Z');
      await expect(page.getByText('Night shift 8')).toBeVisible();
      await button(page, 'Start the shift').click();
      await playWrongDay(page);
      expect(await kept(page)).not.toBeNull();

      await setClock(page, '2027-01-06T12:00:00Z');
      await expect(page.getByText('Shift 11', { exact: true })).toBeVisible();
      await expect(title(page)).toHaveText(real, { useInnerText: true });
      await expectBalance(page, balance);
      await page.reload();
      await expect(title(page)).toHaveText(real, { useInnerText: true });
      // The copy goes once the shift is ahead of it.
      await decideCorrectly(page);
      await nextButton(page).click();
      await expect.poll(() => kept(page)).toBeNull();
    });
  }

  test('it also comes back when nothing but a decision tells the tab', async ({ page }) => {
    await startShift(page);
    await decideCorrectly(page);
    await nextButton(page).click();
    const real = await title(page).innerText();
    await setClock(page, '2027-01-03T12:00:00Z');
    await button(page, 'Start the shift').click();
    await decideCorrectly(page);
    await page.clock.setSystemTime('2027-01-06T12:00:00Z');
    await nextButton(page).click();
    await expect(page.getByText('Shift 11', { exact: true })).toBeVisible();
    await expect(title(page)).toHaveText(real, { useInnerText: true });
  });
});
