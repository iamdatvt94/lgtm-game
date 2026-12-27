import { expect } from '@playwright/test';
import {
  advanceTo,
  button,
  decideCorrectly,
  expectBalance,
  finishShift,
  languages,
  missesFor,
  nextButton,
  now,
  onDesk,
  pressLate,
  probe,
  queueLength,
  startShift,
  status,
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

  await expect(title(page)).toHaveText(puzzle.incident!);
  const company = await page.locator('.company').innerText();
  await expect(verdict(page)).toContainText(`${company} status`);
  // What both versions did comes from the sandbox, on the way to this page.
  await expect(verdict(page).locator('dd').last()).not.toBeEmpty();
  await expect(verdict(page).locator('.lanes')).toHaveAttribute('data-state', 'split');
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
  await expect(status(page)).toContainText('The copies match.');
  await expect(button(page, 'Run')).toBeEnabled();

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

test('a reload starts at the top again', async ({ page }) => {
  const reloadFromBelow = async () => {
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
    await page.reload();
    // The browser can go back to the old place a little after the page has loaded.
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  };
  await page.setViewportSize({ width: 390, height: 600 });
  await startShift(page);
  await reloadFromBelow();
  await expect(title(page)).toBeFocused();

  await page.setViewportSize({ width: 1280, height: 440 });
  await button(page, 'Block, no proof').click();
  await expect(verdict(page)).toBeVisible();
  await reloadFromBelow();
  await expect(verdict(page)).toBeVisible();
});

test('a decision is saved before the browser does anything else', async ({ page }) => {
  await startShift(page);
  await expect(button(page, 'Approve')).toBeEnabled();
  const saved = await button(page, 'Approve').evaluate(async (approve: HTMLElement) => {
    const before = JSON.stringify(localStorage);
    approve.click();
    await new Promise((resolve) => setTimeout(resolve));
    return JSON.stringify(localStorage) !== before;
  });
  expect(saved).toBe(true);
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
  // The sound switch arrives after the first screen.
  await expect(button(page, 'Sound off')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(languages(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Sound off')).toBeFocused();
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
  await expect(button(page, 'Approve')).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(verdict(page).getByRole('heading', { level: 1 })).toBeFocused();
  await expect(nextButton(page)).toBeEnabled();
  await page.keyboard.press('Tab');
  // The page of an outage ends with its button, and the code to read again comes before that.
  if (await page.getByText('Major outage').count()) await page.keyboard.press('Tab');
  await expect(nextButton(page)).toBeFocused();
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
      // A receipt has the code in a part that is closed at first.
      const again = page.getByText('Read the change again');
      if (await again.count()) await again.click();
      const diff = page.locator('.diff');
      await expect(diff).toBeVisible();
      await expectNoOverflow();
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

for (const width of [360, 768, 959]) {
  test(`at ${width}px every result starts with the company, and the balance stays`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startShift(page);
    const company = page.getByRole('region', { name: 'Your company' });
    const funds = page.locator('.funds');
    const seen = async () => {
      await expect(title(page)).toBeFocused();
      await expect(title(page)).toBeInViewport({ ratio: 1 });
      await expect(company).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await expect(funds).toBeInViewport({ ratio: 1 });
      await nextButton(page).click();
    };
    // From the end of a long page, so that nothing is in view by chance.
    const low = () => page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await advanceTo(page, 'bug');
    await low();
    await probe(page, (await onDesk(page)).breakingInput!);
    await expect(verdict(page)).toBeVisible();
    await seen();
    await advanceTo(page, 'bug');
    await low();
    await button(page, 'Approve').click();
    await expect(page.getByText('Major outage')).toBeVisible();
    await expect(nextButton(page)).toBeInViewport({ ratio: 1 });
    await seen();
    await low();
    await button(page, 'Block, no proof').click();
    await expect(verdict(page)).toBeVisible();
    await seen();
  });
}

test('a saved proof is shown as it was saved, and as plain text', async ({ page }) => {
  await startShift(page);
  await advanceTo(page, 'bug');
  await probe(page, (await onDesk(page)).breakingInput!);
  await expect(verdict(page).locator('.lanes')).toHaveAttribute('data-state', 'split');
  await page.reload();
  // The sandbox gives the same again, so the lanes come back.
  await expect(verdict(page).locator('.lanes')).toHaveAttribute('data-state', 'split');

  const markup = '"<img src=x onerror=alert(1)>"';
  await page.evaluate((input) => {
    const shift = JSON.parse(localStorage.getItem('lgtm.daily')!);
    shift.results.at(-1).proof.input = input;
    localStorage.setItem('lgtm.daily', JSON.stringify(shift));
  }, markup);
  await page.reload();
  await expect(verdict(page).locator('dd').first()).toContainText(markup);
  await expect(page.locator('img')).toHaveCount(0);
  await expect(verdict(page).locator('.lanes')).toHaveCount(0);
});
