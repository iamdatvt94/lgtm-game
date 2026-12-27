import {
  expect,
  test as base,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';
import * as fc from 'fast-check';
import { loadQuickJS } from '../../src/engine/quickjs';
import { judge } from '../../src/engine/sandbox';
import { compare } from '../../src/game/comparison';
import { formatMoney } from '../../src/game/money';
import { dailyQueue, shiftNumber } from '../../src/game/queue';
import type { Result } from '../../src/game/shift';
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
/** What the page announces, without the line of the language switch. */
export const status = (page: Page) =>
  page.getByRole('status').and(page.locator(':not(.language) > *'));
export const languages = (page: Page) => page.getByRole('combobox', { name: 'Language' });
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
  await page.getByLabel('Try to break it').fill(input);
  await button(page, 'Run').click();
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

/** What a proof with the breaking input of `puzzle` saves. */
export async function proofOf(puzzle: Puzzle, misses = 0): Promise<Result> {
  const result = judge(await loadQuickJS(), { ...puzzle, input: puzzle.breakingInput! });
  if (result.kind !== 'different') throw new Error(`Nothing breaks ${puzzle.id}`);
  return { decision: 'broken', misses, proof: compare(result) };
}

/**
 * Opens the game as a reload does after the decision on `puzzle`, or with `puzzle` on the desk when
 * there is no `result`. Quicker than playing up to it.
 */
export async function openAt(page: Page, puzzle: Puzzle, result?: Result) {
  const other = puzzles.find((candidate) => candidate !== puzzle)!;
  const save = {
    version: 1,
    status: result ? 'reviewed' : 'reviewing',
    number: shiftNumber(new Date()),
    queue: [puzzle.id, other.id],
    results: result ? [result] : [],
    tried: [],
  };
  // From an empty page, because the game would save its own shift over this one.
  const body = '<!doctype html><link rel="icon" href="data:," />';
  await page.route('**/empty', (route) => route.fulfill({ contentType: 'text/html', body }));
  await page.goto('/empty');
  await page.evaluate((text) => {
    localStorage.clear();
    localStorage.setItem('lgtm.daily', text);
  }, JSON.stringify(save));
  await page.goto('/');
  if (result) await expect(nextButton(page)).toBeEnabled();
  else await expect(title(page)).toHaveText(puzzle.title);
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

/** The time in the page, in milliseconds since 1970. */
export const now = (page: Page) => page.evaluate(() => performance.timeOrigin + performance.now());

/**
 * Presses `target` once it takes input, with an input that was made at `madeAt`. This is what a busy
 * computer does to the second half of a double click.
 */
export async function pressLate(
  page: Page,
  target: Locator,
  input: 'click' | 'Enter',
  madeAt: number,
) {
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

/** As in a browser without a graphics card. The page shows the cut-out of the company. */
export const withoutWebGL = (where: Page | BrowserContext) =>
  where.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string) {
      return kind.startsWith('webgl') ? null : getContext.call(this, kind);
    } as typeof getContext;
  });
