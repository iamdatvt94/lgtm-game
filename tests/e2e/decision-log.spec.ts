import { expect, type Page } from '@playwright/test';
import { loadQuickJS } from '../../src/engine/quickjs';
import { judge } from '../../src/engine/sandbox';
import { MAX_INPUT_LENGTH, type LogEntry } from '../../src/game/log';
import { COPY_PREFIX, LOG_KEY } from '../../src/game/logStorage';
import { isPlainText } from '../../src/game/text';
import {
  button,
  decideCorrectly,
  finishShift,
  nextButton,
  onDesk,
  queueLength,
  startShift,
  test,
  title,
  verdict,
  withoutWebGL,
} from './helpers';

// Whole shifts in several tabs take minutes when 3D is drawn without a graphics card.
test.beforeEach(({ context }) => withoutWebGL(context));

const DAILY_KEY = 'lgtm.daily';
const SHIFT = 10;

// Noon on the day of shift 10. A fixed day keeps the shift number above zero on any machine: a
// shift before the first day has no positive number and is not logged.
test.beforeEach(({ context }) => context.clock.install({ time: '2027-01-05T12:00:00Z' }));

const saved = (page: Page, key: string) => page.evaluate((name) => localStorage.getItem(name), key);
const save = (page: Page, key: string, value: string) =>
  page.evaluate(({ name, text }) => localStorage.setItem(name, text), { name: key, text: value });
const savedKeys = (page: Page) => page.evaluate(() => Object.keys(localStorage).sort());

async function savedLog(page: Page) {
  const text = await saved(page, LOG_KEY);
  return text === null ? null : (JSON.parse(text) as { seed: number; entries: LogEntry[] });
}
const entries = async (page: Page) => (await savedLog(page))?.entries ?? [];

/** Decides the request on the desk correctly. Returns what the log must say about it. */
async function decide(page: Page, shift = SHIFT): Promise<LogEntry> {
  const puzzle = await onDesk(page);
  const delta = await decideCorrectly(page);
  if (puzzle.verdict === 'clean') {
    return { shift, id: puzzle.id, outcome: 'shipped-clean', misses: 0, delta };
  }
  // The log keeps the input as the judge wrote it, so the judge is asked here too.
  const proof = judge(await loadQuickJS(), { ...puzzle, input: puzzle.breakingInput! });
  if (proof.kind === 'invalid') throw new Error(`The proof of ${puzzle.id} is not valid`);
  const entry: LogEntry = { shift, id: puzzle.id, outcome: 'caught', misses: 0, delta };
  return isPlainText(proof.input, MAX_INPUT_LENGTH) ? { ...entry, input: proof.input } : entry;
}

test('two tabs each decide a request, and the log keeps both', async ({ page, context }) => {
  const other = await context.newPage();
  await startShift(page);
  await other.goto('/');
  await expect(title(other)).toHaveText(await title(page).innerText());

  const first = await decide(page);
  await expect.poll(() => entries(other)).toEqual([first]);
  await nextButton(page).click();
  await expect(other.getByText('Request 2 of')).toBeVisible();
  const second = await decide(other);
  await expect.poll(() => entries(page)).toEqual([first, second]);

  const { seed } = (await savedLog(page))!;
  expect(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32).toBe(true);
  await nextButton(other).click();
  const third = await decide(page);
  await expect
    .poll(() => savedLog(other))
    .toEqual({ version: 1, seed, entries: [first, second, third] });
});

test('a tab that missed the news cannot decide a request again', async ({ page, context }) => {
  // A tab restored from the back/forward cache or slept by the browser gets no storage event.
  await page.addInitScript(() =>
    addEventListener('storage', (event) => event.stopImmediatePropagation(), true),
  );
  await startShift(page);
  const other = await context.newPage();
  await other.goto('/');
  const first = await decide(other);
  await expect(button(page, 'Block, no proof')).toBeVisible();

  await button(page, 'Block, no proof').click();
  await expect(verdict(page)).toHaveText(await verdict(other).innerText(), { useInnerText: true });
  await expect.poll(() => entries(page)).toEqual([first]);

  await nextButton(page).click();
  const second = await decide(page);
  await expect.poll(() => entries(other)).toEqual([first, second]);
});

test('the first decision stays in the log when a tab decides from an old read', async ({
  page,
  context,
}) => {
  // Browsers do not lock storage between tabs, so a tab can act on a daily save that another tab
  // has just replaced. This tab can be told to keep reading the daily save as it was.
  const late = await context.newPage();
  await late.addInitScript(() => {
    const read = Storage.prototype.getItem;
    let old: string | null | undefined;
    Storage.prototype.getItem = function getItem(key: string) {
      return key === 'lgtm.daily' && old !== undefined ? old : read.call(this, key);
    };
    Object.assign(window, {
      keepOldDaily: () => {
        old = read.call(localStorage, 'lgtm.daily');
      },
    });
  });
  await startShift(page);
  await late.goto('/');
  await expect(title(late)).toHaveText(await title(page).innerText());
  await late.evaluate(() => (window as unknown as { keepOldDaily(): void }).keepOldDaily());

  const first = await decide(page);
  await expect.poll(() => entries(page)).toEqual([first]);

  await button(late, 'Block, no proof').click();
  await expect(verdict(late)).toBeVisible();
  // The late tab really decided, and its daily save shows it.
  await expect
    .poll(async () => JSON.parse((await saved(page, DAILY_KEY))!).results[0].decision)
    .toBe('blocked');
  expect(await entries(page)).toEqual([first]);
  expect(await entries(late)).toEqual([first]);
});

test('the next day keeps the day before, also when it was saved without a log', async ({
  page,
}) => {
  await startShift(page);
  const yesterday: LogEntry[] = [];
  while (await page.locator('.desk').count()) {
    yesterday.push(await decide(page));
    await nextButton(page).click();
  }
  await expect(page.getByText(`Shift ${SHIFT} report`)).toBeVisible();
  expect(yesterday).toHaveLength(queueLength);
  expect(await entries(page)).toEqual(yesterday);

  // A player who finished this shift before the log existed has only the daily save.
  await page.evaluate((key) => localStorage.removeItem(key), LOG_KEY);
  await page.clock.setSystemTime('2027-01-06T08:00:00Z');
  await page.reload();
  await expect(page.getByText(`Night shift ${SHIFT + 1}`)).toBeVisible();
  await expect.poll(() => entries(page)).toEqual(yesterday);
  const { seed } = (await savedLog(page))!;

  await button(page, 'Start the shift').click();
  await expect(page.getByText(`Shift ${SHIFT + 1}`, { exact: true })).toBeVisible();
  const today = await decide(page, SHIFT + 1);
  await expect.poll(() => entries(page)).toEqual([...yesterday, today]);
  expect((await savedLog(page))!.seed).toBe(seed);
  expect(JSON.parse((await saved(page, DAILY_KEY))!).number).toBe(SHIFT + 1);

  await page.reload();
  await expect(verdict(page)).toBeVisible();
  expect(await entries(page)).toEqual([...yesterday, today]);
});

test('practice is never logged', async ({ page }) => {
  await startShift(page);
  await finishShift(page);
  const log = await saved(page, LOG_KEY);
  expect(await entries(page)).toHaveLength(queueLength);

  await button(page, 'Practice in random order').click();
  await expect(page.getByText('Practice', { exact: true })).toBeVisible();
  await decideCorrectly(page);
  await nextButton(page).click();
  await button(page, 'Block, no proof').click();
  await expect(verdict(page)).toBeVisible();
  await nextButton(page).click();
  await expect(page.getByText('Request 3 of')).toBeVisible();
  expect(await saved(page, LOG_KEY)).toBe(log);

  await page.reload();
  await expect(page.getByText(`Shift ${SHIFT} report`)).toBeVisible();
  expect(await saved(page, LOG_KEY)).toBe(log);
});

test('a save that cannot be read is copied aside, never overwritten', async ({ page }) => {
  await page.goto('/');
  await save(page, LOG_KEY, '{oops');
  await startShift(page);
  const first = await decide(page);
  await expect.poll(() => entries(page)).toEqual([first]);
  expect(await saved(page, `${COPY_PREFIX}1`)).toBe('{oops');

  await save(page, LOG_KEY, 'not a log either');
  await nextButton(page).click();
  const second = await decide(page);
  await expect.poll(() => entries(page)).toEqual([first, second]);
  expect(await saved(page, `${COPY_PREFIX}1`)).toBe('{oops');
  expect(await saved(page, `${COPY_PREFIX}2`)).toBe('not a log either');
  expect(await savedKeys(page)).toEqual(
    [DAILY_KEY, LOG_KEY, `${COPY_PREFIX}1`, `${COPY_PREFIX}2`].sort(),
  );
});

test('a save from a newer version is left untouched', async ({ page }) => {
  const newer = JSON.stringify({ version: 2, seed: 7, company: { floors: 3 }, entries: [] });
  await page.goto('/');
  await save(page, LOG_KEY, newer);
  await startShift(page);
  await decide(page);
  await nextButton(page).click();
  await decide(page);
  await expect.poll(async () => JSON.parse((await saved(page, DAILY_KEY))!).results.length).toBe(2);
  expect(await saved(page, LOG_KEY)).toBe(newer);
  expect(await savedKeys(page)).toEqual([DAILY_KEY, LOG_KEY]);

  await page.reload();
  await expect(verdict(page)).toBeVisible();
  await expect(page.getByText('Request 2 of')).toBeVisible();
  expect(await saved(page, LOG_KEY)).toBe(newer);
});
