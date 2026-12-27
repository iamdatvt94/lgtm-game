import { expect, type Locator, type Page } from '@playwright/test';
import {
  advanceTo,
  button,
  decideCorrectly,
  expectBalance,
  finishShift,
  missesFor,
  nextButton,
  onDesk,
  probe,
  queueLength,
  startShift,
  test,
  title,
  verdict,
} from './helpers';
import { formatMoney } from '../../src/game/money';

test('a perfect shift ends in a report without spoilers', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await startShift(page);

  let balance = 250_000;
  for (let position = 1; position <= queueLength; position++) {
    await expect(page.getByText(`Request ${position} of ${queueLength}`)).toBeVisible();
    balance += await decideCorrectly(page);
    await expectBalance(page, balance);
    await nextButton(page).click();
  }

  await expect(title(page)).toHaveText('The company is better off with you.');
  await button(page, 'Copy result').click();
  await expect(page.getByText('Copied.')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replaceAll('\r', '').split('\n')).toEqual([
    expect.stringMatching(
      new RegExp(`^LGTM shift -?\\d+: ${queueLength} of ${queueLength} right$`),
    ),
    '🟩'.repeat(queueLength),
    page.url(),
  ]);

  await button(page, 'Practice in random order').click();
  await button(page, 'Block, no proof').click();
  await expect(page.getByText('Practice', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('.report .change b')).toHaveText(formatMoney(balance));
  await expectBalance(page, balance);
});

test('approving a bug costs the incident and explains it', async ({ page }) => {
  await startShift(page);
  const balance = await advanceTo(page, 'bug');
  const puzzle = await onDesk(page);
  await button(page, 'Approve').click();

  await expect(verdict(page)).toContainText(puzzle.incident!);
  await expect(verdict(page)).toContainText(puzzle.explanation);
  await expect(verdict(page)).toContainText(`${puzzle.fn}(${puzzle.breakingInput})`);
  await expectBalance(page, balance - puzzle.incidentCost!);
});

test('approving everything bankrupts the company early', async ({ page }) => {
  await startShift(page);
  let balance = 250_000;
  for (let position = 1; balance > 0; position++) {
    test.skip(position > queueLength, 'These incidents are too cheap to end a shift.');
    const puzzle = await onDesk(page);
    balance += puzzle.verdict === 'bug' ? -puzzle.incidentCost! : 5_000;
    await button(page, 'Approve').click();
    await expectBalance(page, balance);
    await nextButton(page).click();
  }
  await expect(title(page)).toHaveText('The company is out of money.');
  await page.reload();
  await expect(title(page)).toHaveText('The company is out of money.');
});

test('three misses leave only a decision', async ({ page }) => {
  await startShift(page);
  const misses = await missesFor(await onDesk(page));
  for (const [index, input] of misses.entries()) {
    await probe(page, input);
    await expectBalance(page, 250_000 - (index + 1) * 2_000);
  }
  await expect(page.getByLabel('Try to break it')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'No tries left. Approve it or block it.' }),
  ).toBeFocused();
  await expect(page.getByText('The copies match. No bug found, −$2,000.')).toBeVisible();

  await button(page, 'Block, no proof').click();
  await expectBalance(page, 234_000);
});

test('invalid input, the example and repeats are free', async ({ page }) => {
  await startShift(page);
  const puzzle = await onDesk(page);
  const [miss] = await missesFor(puzzle);

  await probe(page, '{');
  await expect(
    page.getByText('That input is not allowed. No charge.', { exact: true }),
  ).toBeVisible();
  await probe(page, ` ${puzzle.exampleInput} /* reformatted */`);
  await expect(page.getByText('This is the example, so no charge.').first()).toBeVisible();
  await expect(button(page, 'Run')).toContainText('3 tries left');
  await expectBalance(page, 250_000);

  await probe(page, miss!);
  await expect(button(page, 'Run')).toContainText('2 tries left');
  await page.reload();
  await probe(page, ` ${miss} /* reformatted */`);
  await expect(page.getByText('You tried this before, so no charge.').first()).toBeVisible();
  await expect(button(page, 'Run')).toContainText('2 tries left');
  await expectBalance(page, 248_000);
});

test('one probe is charged once, however it is submitted', async ({ page }) => {
  await startShift(page);
  const puzzle = await onDesk(page);
  const misses = await missesFor(puzzle);
  const field = page.getByLabel('Try to break it');
  await probe(page, puzzle.exampleInput);
  await expect(page.getByRole('status')).toContainText('The copies match.');

  await field.fill(misses[0]!);
  for (const gap of [30, 100, 250, 600]) {
    await field.press('Enter');
    await page.waitForTimeout(gap);
  }
  await expect(button(page, 'Run')).toContainText('2 tries left');

  await field.fill(misses[1]!);
  await field.focus();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.down('Enter');
    await page.waitForTimeout(33);
  }
  await page.keyboard.up('Enter');
  await expect(button(page, 'Run')).toContainText('1 try left');

  // Only the last miss moves the decision buttons under the pointer.
  await field.fill(misses[2]!);
  await button(page, 'Run').dblclick();
  await expect(
    page.getByRole('heading', { name: 'No tries left. Approve it or block it.' }),
  ).toBeVisible();
  await expectBalance(page, 244_000);
});

/** The time in the page, in milliseconds since 1970. */
const now = (page: Page) => page.evaluate(() => performance.timeOrigin + performance.now());

/**
 * Presses `target` once it takes input, with an input that was made at `madeAt`. This is what a busy
 * computer does to the second half of a double click.
 */
async function pressLate(page: Page, target: Locator, input: 'click' | 'Enter', madeAt: number) {
  await expect(target).toBeEnabled();
  const handled = page.evaluate(
    () =>
      new Promise<number>((resolve) =>
        addEventListener('click', (event) => resolve(performance.timeOrigin + event.timeStamp), {
          once: true,
        }),
      ),
  );
  const timestamp = madeAt / 1000;
  const devtools = await page.context().newCDPSession(page);
  if (input === 'click') {
    await target.scrollIntoViewIfNeeded();
    const box = (await target.boundingBox())!;
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const press = { ...at, button: 'left', clickCount: 1, timestamp } as const;
    await devtools.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...press });
    await devtools.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...press });
  } else {
    await target.focus();
    const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, timestamp };
    await devtools.send('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...key });
    await devtools.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
  }
  // The page got the input, and with the early time.
  expect(Math.abs((await handled) - madeAt)).toBeLessThan(50);
  await devtools.detach();
}

for (const input of ['click', 'Enter'] as const) {
  test(`an early ${input} that arrives late never decides or skips the next screen`, async ({
    page,
  }) => {
    await startShift(page);
    let before = await now(page);
    await button(page, 'Block, no proof').click();
    await pressLate(page, nextButton(page), input, before + 100);
    await expect(verdict(page)).toBeVisible();

    before = await now(page);
    await nextButton(page).click();
    await expect(verdict(page)).toHaveCount(0);
    await pressLate(page, button(page, 'Approve'), input, before + 100);
    await expect(verdict(page)).toHaveCount(0);

    // An input made after the wait counts.
    await button(page, 'Approve').click();
    await expect(verdict(page)).toBeVisible();
  });
}

test('a reload keeps the shift', async ({ page }) => {
  await startShift(page);
  const balance = 250_000 + (await decideCorrectly(page));
  await nextButton(page).click();
  const puzzle = await onDesk(page);
  const [miss] = await missesFor(puzzle);
  await probe(page, miss!);
  await expectBalance(page, balance - 2_000);

  await page.reload();
  await expect(title(page)).toHaveText(puzzle.title);
  await expect(button(page, 'Run')).toContainText('2 tries left');
  await expectBalance(page, balance - 2_000);
});

for (const [name, file] of [
  ['WebAssembly', '**/*.wasm'],
  ['worker', '**/worker*.js'],
] as const) {
  test(`a sandbox whose ${name} fails to load is free and can be retried`, async ({
    page,
    problems,
  }) => {
    await page.route(file, (route) => route.abort());
    await startShift(page);
    const [miss] = await missesFor(await onDesk(page));
    await probe(page, miss!);
    await expect(
      page.getByText('The sandbox broke, not the code. No charge.', { exact: true }),
    ).toBeVisible();
    await expectBalance(page, 250_000);
    problems.length = 0;

    await page.unroute(file);
    await button(page, 'Run').click();
    await expectBalance(page, 248_000);
  });
}

for (const [phase, message] of [
  ['input', 'That input takes too long to build.'],
  ['puzzle', 'The sandbox broke, not the code. No charge.'],
] as const) {
  test(`a probe that the wall clock stops in the ${phase} is free`, async ({ page }) => {
    await page.route('**/worker*.js', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `onmessage = ({ data }) => postMessage({ id: data.id, running: '${phase}' });`,
      }),
    );
    await startShift(page);
    const [miss] = await missesFor(await onDesk(page));
    await probe(page, miss!);
    await expect(page.locator('.note').getByText(message)).toBeVisible({ timeout: 20_000 });
    await expectBalance(page, 250_000);
  });
}

test('nothing can be submitted while a probe runs', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/*.wasm', async (route) => {
    await held;
    await route.continue();
  });
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  await probe(page, miss!);
  await expect(button(page, 'Run')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('.note')).toHaveText('Running both versions…');
  await button(page, 'Run').dispatchEvent('click');
  await button(page, 'Approve').dispatchEvent('click');
  release();

  await expect(button(page, 'Run')).toContainText('2 tries left');
  await expectBalance(page, 248_000);
});

test('the keyboard is enough', async ({ page }) => {
  await page.goto('/');
  await expect(button(page, 'Start the shift')).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(title(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByText('Full rules')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Try to break it')).toBeFocused();
  await expect(button(page, 'Run')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(page.getByText('This is the example, so no charge.').first()).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(button(page, 'Approve')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(verdict(page).getByRole('heading', { level: 2 })).toBeFocused();
  await expect(nextButton(page)).toBeEnabled();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(title(page)).toBeFocused();
});

for (const textSize of ['100%', '200%']) {
  test(`a 360px screen with ${textSize} text never scrolls sideways`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const expectNoOverflow = async () => {
      // Set by script, because the Content-Security-Policy blocks style elements.
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), textSize);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    };

    await page.goto('/');
    if (textSize === '100%') await expect(button(page, 'Start the shift')).toBeInViewport();
    await expectNoOverflow();
    await button(page, 'Start the shift').click();
    await finishShift(page, async () => {
      await expectNoOverflow();
      const diff = page.locator('.diff');
      await expect(diff).toBeVisible();
      expect(await diff.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
    });
    await expect(button(page, 'Copy result')).toBeVisible();
    await expectNoOverflow();
  });
}

test('a phone shows the balance at all times, and it never moves', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  await probe(page, miss!);
  const funds = page.locator('.funds');
  await expect(funds).toContainText('$248,000');
  await expect(funds).toBeInViewport({ ratio: 1 });
  expect(await funds.evaluate((node) => node.getAnimations({ subtree: true }).length)).toBe(0);
});
