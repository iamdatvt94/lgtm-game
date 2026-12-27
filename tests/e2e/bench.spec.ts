import { expect, type Page } from '@playwright/test';
import {
  advanceTo,
  button,
  expectBalance,
  missesFor,
  now,
  onDesk,
  pressLate,
  probe,
  startShift,
  test,
  title,
  verdict,
  withoutWebGL,
} from './helpers';

const lanes = (page: Page) => page.locator('.lanes');
const field = (page: Page) => page.getByLabel('Try to break it');
const status = (page: Page) => page.getByRole('status');
const printing = (page: Page) => page.waitForSelector('.lanes[data-state=printing]');
const savedShift = (page: Page) => page.evaluate(() => JSON.stringify({ ...localStorage }));

// The bench is the same without 3D, and without a graphics card 3D takes the time of the bench.
test.beforeEach(({ page }) => withoutWebGL(page));

/** Everything on the page that could tell the result, for every frame until the print ends. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const seen: string[][] = [];
    Object.assign(window, { seen });
    const text = (selector: string) => document.querySelector(selector)?.textContent ?? '';
    const look = () => {
      const state = document.querySelector<HTMLElement>('.lanes')?.dataset.state ?? 'none';
      const slip = document.querySelector('.slip') ? 'slip' : '';
      const told = ['.funds', '#cost', '.note', '[role=status]', '.clues'].map(text);
      seen.push([state, ...told, slip]);
      requestAnimationFrame(look);
    };
    look();
  });
  return () =>
    page.evaluate(() =>
      (window as unknown as { seen: string[][] }).seen
        .filter(([state]) => state === 'printing')
        .map(([, ...told]) => told.join('|')),
    );
}

test('nothing tells a miss before the print ends', async ({ page }) => {
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  const during = await watch(page);
  await probe(page, miss!);
  await expectBalance(page, 248_000);
  const told = await during();
  expect(told.length).toBeGreaterThan(5);
  expect([...new Set(told)]).toHaveLength(1);
  expect(told[0]).not.toContain('The copies');
  expect(told[0]).toContain('$250,000');
  expect(told[0]).toContain('3 tries left');
  await expect(status(page)).toContainText('$2,000 charged. 2 tries left.');
});

test('nothing tells a proof before the lanes part', async ({ page }) => {
  await startShift(page);
  const balance = await advanceTo(page, 'bug');
  const puzzle = await onDesk(page);
  const during = await watch(page);
  await probe(page, puzzle.breakingInput!);
  await expect(verdict(page)).toBeVisible();
  const told = await during();
  expect(told.length).toBeGreaterThan(5);
  expect([...new Set(told)]).toHaveLength(1);
  expect(told[0]).not.toContain('The copies');
  expect(told[0]).not.toContain('slip');
  await expectBalance(page, balance + 20_000);
});

test('the result comes within a second and a half of the press', async ({ page }) => {
  await startShift(page);
  await advanceTo(page, 'bug');
  const puzzle = await onDesk(page);
  // The first run also starts the engine.
  await probe(page, puzzle.exampleInput);
  await expect(status(page)).toContainText('The copies match.');
  await field(page).fill(puzzle.breakingInput!);
  await page.evaluate(() => {
    addEventListener('keydown', () => performance.mark('press'), { once: true, capture: true });
    new MutationObserver(() => {
      if (document.querySelector('.slip')) performance.mark('slip');
    }).observe(document.body, { childList: true, subtree: true });
  });
  await field(page).press('Enter');
  await expect(verdict(page)).toBeVisible();
  const time = await page.evaluate(() => performance.measure('run', 'press', 'slip').duration);
  expect(time).toBeLessThan(1_500);
});

test('no press and no click of a screen reader decides during the print', async ({ page }) => {
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  // From inside the page, so that the clicks cannot come after the print.
  await page.evaluate(() => {
    const watcher = new MutationObserver(() => {
      if (!document.querySelector('.lanes[data-state=printing]')) return;
      watcher.disconnect();
      const buttons = document.querySelectorAll<HTMLButtonElement>('.bench button');
      buttons.forEach((one) => one.click());
      document.body.dataset.clicked = String(buttons.length);
    });
    watcher.observe(document.body, { subtree: true, attributeFilter: ['data-state'] });
  });
  await probe(page, miss!);
  await expectBalance(page, 248_000);
  await page.waitForTimeout(800);
  await expectBalance(page, 248_000);
  await expect(verdict(page)).toHaveCount(0);
  await expect(page.locator('body')).toHaveAttribute('data-clicked', '3');
});

for (const input of ['click', 'Enter'] as const) {
  test(`an early ${input} on Approve, made during the print, arrives late and decides nothing`, async ({
    page,
  }) => {
    await startShift(page);
    const puzzle = await onDesk(page);
    // The example changes nothing on the bench, so only the print itself locks the buttons.
    await probe(page, puzzle.exampleInput);
    await printing(page);
    const during = await now(page);
    await expect(status(page)).toContainText('The copies match.');
    await pressLate(page, button(page, 'Approve'), input, during);
    await page.waitForTimeout(700);
    await expect(verdict(page)).toHaveCount(0);
    await button(page, 'Approve').click();
    await expect(verdict(page)).toBeVisible();
  });
}

test('a held Enter on Run runs once', async ({ page }) => {
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  await field(page).fill(miss!);
  await page.waitForTimeout(600);
  await button(page, 'Run').focus();
  await page.evaluate(() => {
    let prints = 0;
    new MutationObserver((changes) => {
      for (const { target } of changes)
        if ((target as HTMLElement).dataset.state === 'printing') prints++;
      document.body.dataset.prints = String(prints);
    }).observe(document.body, { subtree: true, attributeFilter: ['data-state'] });
  });
  for (let repeat = 0; repeat < 75; repeat++) {
    await page.keyboard.down('Enter');
    await page.waitForTimeout(33);
  }
  await page.keyboard.up('Enter');
  await expectBalance(page, 248_000);
  expect(await page.locator('body').getAttribute('data-prints')).toBe('1');
  await expect(verdict(page)).toHaveCount(0);
});

test('a reload during the print of a miss charges it once', async ({ page }) => {
  await startShift(page);
  const puzzle = await onDesk(page);
  const [miss] = await missesFor(puzzle);
  await probe(page, miss!);
  await printing(page);
  await page.reload();
  await expect(title(page)).toHaveText(puzzle.title);
  await expectBalance(page, 248_000);
  await probe(page, miss!);
  await expect(status(page)).toContainText('You tried this before');
  await expectBalance(page, 248_000);
});

test('a reload during the print of a proof keeps it', async ({ page }) => {
  await startShift(page);
  const balance = await advanceTo(page, 'bug');
  await probe(page, (await onDesk(page)).breakingInput!);
  await printing(page);
  await page.reload();
  await expect(verdict(page)).toContainText('You broke it before the customers did.');
  await expectBalance(page, balance + 20_000);
});

test('Approve waits for its stamp, tells nothing before, and survives a reload', async ({
  page,
}) => {
  await startShift(page);
  const puzzle = await onDesk(page);
  const before = await savedShift(page);
  await page.waitForTimeout(600);
  await button(page, 'Approve').click();
  await expect(page.locator('.approval')).toBeVisible();
  await expect(verdict(page)).toHaveCount(0);
  await expectBalance(page, 250_000);
  expect(await savedShift(page)).not.toBe(before);
  await page.reload();
  await expect(verdict(page)).toBeVisible();
  await expectBalance(page, 250_000 + (puzzle.verdict === 'bug' ? -puzzle.incidentCost! : 5_000));
});

test('Approve does nothing when the window loses the focus under the press', async ({ page }) => {
  await startShift(page);
  await page.waitForTimeout(600);
  const box = (await button(page, 'Approve').boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await page.mouse.up();
  await page.waitForTimeout(800);
  await expect(verdict(page)).toHaveCount(0);
  // The next whole press counts, also from the keyboard.
  await page.keyboard.press('Enter');
  await expect(verdict(page)).toBeVisible();
});

for (const how of ['blocked', 'very slow']) {
  test(`with ${how} lanes the result shows as text`, async ({ page, problems }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/lanes-*.js', async (route) => {
      if (how === 'blocked') return route.abort();
      await held;
      await route.continue();
    });
    await startShift(page);
    const [miss] = await missesFor(await onDesk(page));
    await probe(page, miss!);
    await expect(page.locator('.note')).toContainText('No bug found, −$2,000.');
    await expect(page.locator('.full')).toContainText('Both versions');
    await expect(lanes(page)).toHaveCount(0);
    await expectBalance(page, 248_000);
    release();
    problems.length = 0;
  });
}

test('with a blocked file for the results the shift goes on', async ({ page, problems }) => {
  await page.route('**/outcomes-*.js', (route) => route.abort());
  await startShift(page);
  await page.waitForTimeout(600);
  await button(page, 'Block, no proof').click();
  await expect(verdict(page).getByRole('heading')).toBeFocused();
  await expectBalance(page, 240_000);
  await button(page, 'Next request').click();
  await expect(verdict(page)).toHaveCount(0);
  await expect(field(page)).toBeVisible();
  problems.length = 0;
});

test('a clue goes back into the field, also after a reload', async ({ page }) => {
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  await probe(page, miss!);
  await expectBalance(page, 248_000);
  await page.reload();
  const clue = page.getByRole('list', { name: 'Your clues' }).getByRole('button');
  await expect(clue).toContainText('both');
  await expect(clue).toHaveAttribute('aria-disabled', 'false');
  await field(page).fill('');
  await clue.click();
  await expect(field(page)).toHaveValue(miss!);
  await expect(field(page)).toBeFocused();
});

test('empty and half-typed input is calm', async ({ page }) => {
  await startShift(page);
  for (const text of ['', '[1, ']) {
    await field(page).fill(text);
    await expect(page.locator('.drawn-input')).not.toBeEmpty();
    await expect(page.locator('.note')).toBeEmpty();
    await expect(status(page)).toBeEmpty();
  }
});

test('the bench is docked on a phone, and not on its side', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startShift(page);
  const place = () => page.locator('.bench').evaluate((node) => getComputedStyle(node).position);
  expect(['sticky', 'fixed']).toContain(await place());
  await expect(button(page, 'Run')).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Approve')).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 740, height: 360 });
  expect(['static', 'relative']).toContain(await place());

  // Nor with text so large that the dock would hide the code.
  await page.setViewportSize({ width: 360, height: 740 });
  await expect.poll(place).toBe('fixed');
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await expect.poll(place).not.toBe('fixed');
});
