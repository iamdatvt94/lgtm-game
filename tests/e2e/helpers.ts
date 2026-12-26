import { expect, test as base, type Page } from '@playwright/test';
import * as fc from 'fast-check';
import { loadQuickJS } from '../../src/engine/quickjs';
import { judge } from '../../src/engine/sandbox';
import { formatMoney } from '../../src/game/money';
import { dailyQueue, shiftNumber } from '../../src/game/queue';
import { puzzles } from '../../src/puzzles';
import { fuzzCases } from '../../src/puzzles/test-support/cases';
import type { Puzzle } from '../../src/puzzles/types';

/** Requests in a shift that starts now. Shifts on a mocked date are as long: see queue.test.ts. */
export const queueLength = dailyQueue(puzzles, shiftNumber(new Date())).length;

/** Fails a test on uncaught errors and on anything the Content-Security-Policy blocks. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ context }, use) => {
      const problems: string[] = [];
      context.on('weberror', (error) => problems.push(error.error().message));
      context.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export const title = (page: Page) => page.getByRole('heading', { level: 1 });
export const verdict = (page: Page) => page.getByRole('region', { name: 'Verdict' });
export const nextButton = (page: Page) =>
  page.getByRole('button', { name: /^(Next request|End the shift|Face the consequences)$/ });

export async function startShift(page: Page) {
  await page.goto('/');
  await button(page, 'Start the shift').click();
  await expect(page.getByText(`Request 1 of ${queueLength}`)).toBeVisible();
}

export async function onDesk(page: Page): Promise<Puzzle> {
  const text = await title(page).innerText();
  const puzzle = puzzles.find((candidate) => candidate.title === text);
  if (!puzzle) throw new Error(`No puzzle is titled ${JSON.stringify(text)}`);
  return puzzle;
}

export async function probe(page: Page, input: string) {
  await page.getByLabel('Input for').fill(input);
  await button(page, 'Run probe').click();
}

/** Three different valid inputs that find nothing and are not the example. */
export async function missesFor(puzzle: Puzzle): Promise<string[]> {
  const quickjs = await loadQuickJS();
  const example = judge(quickjs, { ...puzzle, input: puzzle.exampleInput });
  const found = new Set<string>();
  for (const args of await fc.sample(fuzzCases[puzzle.id]!.args, { seed: 1, numRuns: 200 })) {
    const result = judge(quickjs, { ...puzzle, input: JSON.stringify(args).slice(1, -1) });
    if (result.kind !== 'same' || example.kind !== 'same') continue;
    if (result.input !== example.input) found.add(result.input);
    if (found.size === 3) return [...found];
  }
  throw new Error(`Too few misses for ${puzzle.id}`);
}

export const expectBalance = (page: Page, amount: number) =>
  expect(page.locator('.funds')).toContainText(formatMoney(amount));

/** Decides the current request correctly and returns the money it earns. */
export async function decideCorrectly(page: Page): Promise<number> {
  const puzzle = await onDesk(page);
  if (puzzle.verdict === 'clean') {
    await button(page, 'Approve').click();
    await expect(verdict(page)).toBeVisible();
    return 5_000;
  }
  await probe(page, puzzle.breakingInput!);
  await expect(page.getByText('You broke it before the customers did.')).toBeVisible();
  return 20_000;
}

/** Decides correctly until a request with `wanted` is on the desk. Returns the balance. */
export async function advanceTo(page: Page, wanted: Puzzle['verdict']): Promise<number> {
  let balance = 250_000;
  while ((await onDesk(page)).verdict !== wanted) {
    balance += await decideCorrectly(page);
    await nextButton(page).click();
  }
  return balance;
}

/** Plays from the request on the desk to the report. */
export async function finishShift(page: Page, each = async () => {}) {
  while (await page.locator('.desk').count()) {
    await each();
    await decideCorrectly(page);
    await each();
    await nextButton(page).click();
  }
}
