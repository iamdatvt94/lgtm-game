import { expect, test as base, type Page } from '@playwright/test';
import { formatMoney } from '../../src/game/money';
import { SHIFT_LENGTH } from '../../src/game/rules';
import { puzzles } from '../../src/puzzles';
import type { Puzzle } from '../../src/puzzles/types';

const queueLength = Math.min(SHIFT_LENGTH, puzzles.length);

/** Fails a test on uncaught errors and on anything the Content-Security-Policy blocks. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });

async function startShift(page: Page) {
  await page.goto('/');
  await button(page, 'Start the shift').click();
  await expect(page.getByText(`Request 1 of ${queueLength}`)).toBeVisible();
}

async function onDesk(page: Page): Promise<Puzzle> {
  const text = await title(page).innerText();
  const puzzle = puzzles.find((candidate) => candidate.title === text);
  if (!puzzle) throw new Error(`No puzzle is titled ${JSON.stringify(text)}`);
  return puzzle;
}

async function probe(page: Page, input: string) {
  await page.getByLabel('Input for').fill(input);
  await button(page, 'Run probe').click();
}

const next = (page: Page) =>
  page.getByRole('button', { name: /^(Next request|End the shift)$/ }).click();

const expectBalance = (page: Page, amount: number) =>
  expect(page.getByText('Company balance')).toContainText(formatMoney(amount));

/** Decides the current request correctly and returns the money it earns. */
async function decideCorrectly(page: Page): Promise<number> {
  const puzzle = await onDesk(page);
  if (puzzle.verdict === 'clean') {
    await button(page, 'Approve').click();
    return 5_000;
  }
  await probe(page, puzzle.breakingInput!);
  await expect(page.getByText('You broke it before the customers did.')).toBeVisible();
  return 20_000;
}

/** Decides correctly until a request with `verdict` is on the desk. Returns the balance. */
async function advanceTo(page: Page, verdict: Puzzle['verdict']): Promise<number> {
  let balance = 250_000;
  while ((await onDesk(page)).verdict !== verdict) {
    balance += await decideCorrectly(page);
    await next(page);
  }
  return balance;
}

test('a perfect shift ends in a report without spoilers', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await startShift(page);

  let balance = 250_000;
  for (let position = 1; position <= queueLength; position++) {
    await expect(page.getByText(`Request ${position} of ${queueLength}`)).toBeVisible();
    balance += await decideCorrectly(page);
    await expectBalance(page, balance);
    await next(page);
  }

  await expect(title(page)).toHaveText('The company is better off with you.');
  await button(page, 'Copy result').click();
  await expect(page.getByText('Copied.')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replaceAll('\r', '').split('\n')).toEqual([
    expect.stringMatching(/^LGTM shift \d+$/),
    '🟩'.repeat(queueLength),
    `Final balance: ${formatMoney(balance)}`,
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

  const verdict = page.getByRole('region', { name: 'Verdict' });
  await expect(verdict).toContainText(puzzle.incident!);
  await expect(verdict).toContainText(puzzle.explanation);
  await expect(verdict).toContainText(`${puzzle.fn}(${puzzle.breakingInput})`);
  await expectBalance(page, balance - puzzle.incidentCost!);
});

test('three misses leave only a decision', async ({ page }) => {
  await startShift(page);
  const { exampleInput } = await onDesk(page);
  for (let miss = 1; miss <= 3; miss++) {
    await probe(page, exampleInput);
    await expectBalance(page, 250_000 - miss * 2_000);
  }
  await expect(page.getByLabel('Input for')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'No probes left. Decide.' })).toBeFocused();
  await expect(page.getByText('No bug found')).toBeVisible();

  await button(page, 'Block without proof').click();
  await expectBalance(page, 234_000);
});

test('invalid input is free', async ({ page }) => {
  await startShift(page);
  await probe(page, '{');
  await expect(page.getByText('Invalid input, no charge.')).toBeVisible();
  await expect(page.getByText('3 misses left.')).toBeVisible();
  await expectBalance(page, 250_000);
});

test('a reload keeps the shift', async ({ page }) => {
  await startShift(page);
  const balance = 250_000 + (await decideCorrectly(page));
  await next(page);
  const { title: current, exampleInput } = await onDesk(page);
  await probe(page, exampleInput);
  await expectBalance(page, balance - 2_000);

  await page.reload();
  await expect(title(page)).toHaveText(current);
  await expect(page.getByText('2 misses left.')).toBeVisible();
  await expectBalance(page, balance - 2_000);
});

test('a broken sandbox is free and can be retried', async ({ page, problems }) => {
  await page.route('**/*.wasm', (route) => route.abort());
  await startShift(page);
  const { exampleInput } = await onDesk(page);
  await probe(page, exampleInput);
  await expect(page.getByText('The sandbox broke, not the code.')).toBeVisible();
  await expectBalance(page, 250_000);
  problems.length = 0;

  await page.unroute('**/*.wasm');
  await button(page, 'Run probe').click();
  await expectBalance(page, 248_000);
});

test('nothing can be submitted while a probe runs', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/*.wasm', async (route) => {
    await held;
    await route.continue();
  });
  await startShift(page);
  await button(page, 'Run probe').click();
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
  await page.keyboard.press('Enter');
  await expect(page.getByText('No bug found')).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(button(page, 'Approve')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('region', { name: 'Verdict' }).getByRole('heading', { level: 2 }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(title(page)).toBeFocused();
});

test('a 360px screen never scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const expectNoOverflow = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);

  await page.goto('/');
  await expect(button(page, 'Start the shift')).toBeInViewport();
  await expectNoOverflow();
  await button(page, 'Start the shift').click();

  for (let position = 1; position <= queueLength; position++) {
    await expect(page.locator('.cm-editor')).toBeVisible();
    await expectNoOverflow();
    await decideCorrectly(page);
    await expectNoOverflow();
    await next(page);
  }
  await expect(button(page, 'Copy result')).toBeVisible();
  await expectNoOverflow();
});
