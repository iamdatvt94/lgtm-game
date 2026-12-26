import { expect } from '@playwright/test';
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
  await button(page, 'Block without proof').click();
  await expect(page.getByText('Practice', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(formatMoney(balance), { exact: true })).toBeVisible();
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
  await expect(page.getByLabel('Input for')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'No probes left. Decide.' })).toBeFocused();
  await expect(page.getByText('No bug found')).toBeVisible();

  await button(page, 'Block without proof').click();
  await expectBalance(page, 234_000);
});

test('invalid input, the example and repeats are free', async ({ page }) => {
  await startShift(page);
  const puzzle = await onDesk(page);
  const [miss] = await missesFor(puzzle);

  await probe(page, '{');
  await expect(page.getByText('Invalid input, no charge.')).toBeVisible();
  await probe(page, ` ${puzzle.exampleInput} /* reformatted */`);
  await expect(page.getByText('That is the example, no charge.')).toBeVisible();
  await expect(page.getByText('3 misses left.')).toBeVisible();
  await expectBalance(page, 250_000);

  await probe(page, miss!);
  await expect(page.getByText('2 misses left.')).toBeVisible();
  await page.reload();
  await probe(page, ` ${miss} /* reformatted */`);
  await expect(page.getByText('Already tried, no charge.')).toBeVisible();
  await expect(page.getByText('2 misses left.')).toBeVisible();
  await expectBalance(page, 248_000);
});

test('one probe is charged once, however it is submitted', async ({ page }) => {
  await startShift(page);
  const puzzle = await onDesk(page);
  const misses = await missesFor(puzzle);
  const field = page.getByLabel('Input for');
  await probe(page, puzzle.exampleInput);
  await expect(page.getByRole('status')).toContainText('Expected');

  await field.fill(misses[0]!);
  for (const gap of [30, 100, 250, 600]) {
    await field.press('Enter');
    await page.waitForTimeout(gap);
  }
  await expect(page.getByText('2 misses left.')).toBeVisible();

  await field.fill(misses[1]!);
  await field.focus();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.down('Enter');
    await page.waitForTimeout(33);
  }
  await page.keyboard.up('Enter');
  await expect(page.getByText('1 miss left.')).toBeVisible();

  // Only the last miss moves the decision buttons under the pointer.
  await field.fill(misses[2]!);
  await button(page, 'Run probe').dblclick();
  await expect(page.getByRole('heading', { name: 'No probes left. Decide.' })).toBeVisible();
  await expectBalance(page, 244_000);
});

test('a double click never decides or skips the next screen', async ({ page }) => {
  await startShift(page);
  const clickAt = async (name: string | RegExp) => {
    const box = (await page.getByRole('button', { name }).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  await button(page, 'Block without proof').click();
  await clickAt(/^Next request$/);
  await page.waitForTimeout(700);
  await expect(verdict(page)).toBeVisible();

  await nextButton(page).click();
  await clickAt(/^Approve$/);
  await page.waitForTimeout(700);
  await expect(verdict(page)).toHaveCount(0);
});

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
  await expect(page.getByText('2 misses left.')).toBeVisible();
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
    await expect(page.getByText('The sandbox broke, not the code.')).toBeVisible();
    await expectBalance(page, 250_000);
    problems.length = 0;

    await page.unroute(file);
    await button(page, 'Run probe').click();
    await expectBalance(page, 248_000);
  });
}

for (const [phase, message] of [
  ['input', 'That input takes too long to build.'],
  ['puzzle', 'The sandbox broke, not the code.'],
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
    await expect(page.getByText(message)).toBeVisible({ timeout: 20_000 });
    await expectBalance(page, 250_000);
  });
}

for (const outcome of ['hangs', 'fails'] as const) {
  test(`the code is readable when the diff viewer ${outcome}`, async ({ page, problems }) => {
    await page.route('**/diffEditor*.js', (route) =>
      outcome === 'fails' ? route.abort() : undefined,
    );
    await startShift(page);
    const { before, after } = await onDesk(page);
    await expect(page.locator('.diff')).toContainText(before.trim());
    await expect(page.locator('.diff')).toContainText(after.trim());
    await decideCorrectly(page);
    problems.length = 0;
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
  await expect(button(page, 'Running…')).toHaveAttribute('aria-disabled', 'true');
  await button(page, 'Running…').dispatchEvent('click');
  await button(page, 'Approve').dispatchEvent('click');
  release();

  await expect(page.getByText('2 misses left.')).toBeVisible();
  await expectBalance(page, 248_000);
});

test('the keyboard is enough', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(title(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Input for')).toBeFocused();
  await expect(button(page, 'Run probe')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(page.getByText('That is the example, no charge.')).toBeVisible();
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
      await page.addStyleTag({ content: `html { font-size: ${textSize} }` });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    };

    await page.goto('/');
    if (textSize === '100%') await expect(button(page, 'Start the shift')).toBeInViewport();
    await expectNoOverflow();
    await button(page, 'Start the shift').click();
    await finishShift(page, async () => {
      await expect(page.locator('.cm-editor')).toBeVisible();
      await expectNoOverflow();
    });
    await expect(button(page, 'Copy result')).toBeVisible();
    await expectNoOverflow();
  });
}

test('a phone shows the balance and its last change at all times', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  await probe(page, miss!);
  const funds = page.locator('.funds');
  await expect(funds).toContainText('$248,000');
  await expect(funds).toContainText('-$2,000');
  await expect(funds).toBeInViewport({ ratio: 1 });
  expect(await funds.evaluate((node) => node.getAnimations({ subtree: true }).length)).toBe(0);
});
