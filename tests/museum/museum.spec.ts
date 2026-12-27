import { expect, test, type Page } from '@playwright/test';
import { puzzles } from '../../src/puzzles';

const KEY = 'lgtm.log';
const bugs = puzzles.filter(({ verdict }) => verdict === 'bug');

let problems: string[];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('console', (message) => {
    // This also catches what the content policy refuses.
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
});
test.afterEach(() => expect(problems).toEqual([]));

const caught = (shift: number, id: string, input?: string) => ({
  shift,
  id,
  outcome: 'caught',
  misses: 1,
  delta: 18_000,
  input,
});
const escaped = (shift: number, id: string) => ({
  shift,
  id,
  outcome: 'shipped-bug',
  misses: 0,
  delta: -40_000,
});
const logOf = (...entries: unknown[]) => JSON.stringify({ version: 1, seed: 7, entries });

/** Three exhibits. The first has a list, so it has the widest lanes. */
const SOME = logOf(
  caught(3, 'location-count', '[[7, 101], [8, 1]]'),
  escaped(4, 'shipping-fee'),
  caught(9, 'rate-limit', '[0, 50, 60, 70], 2'),
);

async function visit(page: Page, log: string | null, query = '') {
  await page.addInitScript(
    ([key, text]) => {
      // Not again on a reload, so a test sees what the page left.
      if (text !== null && localStorage.getItem(key!) === null) localStorage.setItem(key!, text!);
    },
    [KEY, log] as const,
  );
  await page.goto(`museum.html${query}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your bug museum');
}

const exhibit = (page: Page, id: string) =>
  page.getByRole('listitem').filter({ hasText: puzzles.find((puzzle) => puzzle.id === id)!.title });
const show = (page: Page, id: string) =>
  exhibit(page, id).getByRole('button', { name: 'Show how it broke' });
const hide = (page: Page, id: string) =>
  exhibit(page, id).getByRole('button', { name: 'Hide how it broke' });

/** Everything that a person, a screen reader, a script or the clipboard can get from the page. */
async function everything(page: Page): Promise<string> {
  const copied = await page.evaluate(() => {
    getSelection()!.selectAllChildren(document.body);
    const text = getSelection()!.toString();
    getSelection()!.removeAllRanges();
    return text;
  });
  const html = await page.evaluate(() => {
    const text = document.createElement('textarea');
    text.innerHTML = document.documentElement.outerHTML;
    return text.value;
  });
  return [copied, html, await page.locator('body').ariaSnapshot()].join('\n');
}

test('a closed exhibit holds no input and no answer', async ({ page }) => {
  // Every bug, half of them caught with an input of their own.
  const secret = '[[4711, 101], [4712, 1]]';
  await visit(
    page,
    logOf(
      ...bugs.map(({ id, breakingInput }, index) => {
        const input = id === 'location-count' ? secret : breakingInput;
        return index % 2 || id === 'location-count'
          ? caught(index + 1, id, input)
          : escaped(index + 1, id);
      }),
    ),
  );
  await expect(page.getByRole('listitem')).toHaveCount(bugs.length);
  // They are checked in turn. When the last is known, all the answers are in memory.
  await show(page, bugs[0]!.id).click();
  await expect(page.locator('.label')).toHaveCount(1);
  await hide(page, bugs[0]!.id).click();

  const found = await everything(page);
  expect(found).toContain(bugs[0]!.title);
  expect(found).not.toContain('4711');
  for (const { id, fn, breakingInput, explanation, incident } of bugs) {
    expect(found, id).not.toContain(`${fn}(`);
    expect(found, id).not.toContain(explanation.slice(0, 30));
    expect(found, id).not.toContain(incident!.slice(0, 30));
    // A shorter one, such as `11`, could be part of anything.
    if (breakingInput!.length > 4) expect(found, id).not.toContain(breakingInput);
  }
  for (const lanes of await page.locator('.lanes').all()) {
    await expect(lanes).toHaveAttribute('data-state', 'blank');
  }
});

test('a press shows the input and the lanes of that exhibit only, and hides them', async ({
  page,
}) => {
  await visit(page, SOME);
  const closed = await page.locator('#root').innerHTML();
  await show(page, 'location-count').click();
  const card = exhibit(page, 'location-count');
  await expect(card.locator('.lanes')).toHaveAttribute('data-state', 'split');
  await expect(card.locator('.label > div')).toHaveText([
    'Your inputcountLocations([[7, 101], [8, 1]])',
    'Old code2',
    'New code1',
    /^What was wrong/,
  ]);
  await expect(page.locator('.label')).toHaveCount(1);

  await hide(page, 'location-count').click();
  await expect(card.locator('.lanes')).toHaveAttribute('data-state', 'blank');
  const cleared = await page.locator('#root').innerHTML();
  // Only the announcement can differ, for a press that had to wait.
  const plain = (html: string) => html.replace(/<p role="status".*?<\/p>/g, '');
  expect(plain(cleared)).toBe(plain(closed));
});

test('an escaped bug shows the input that would have caught it', async ({ page }) => {
  await visit(page, SOME);
  await show(page, 'shipping-fee').click();
  await expect(exhibit(page, 'shipping-fee').locator('.label > div').first()).toHaveText(
    'This input would have caught itshippingFee(2500, 0)',
  );
});

test('an input that was not kept is not called yours', async ({ page }) => {
  await visit(page, logOf(caught(3, 'shipping-fee')));
  await show(page, 'shipping-fee').click();
  await expect(page.locator('.label > div').first()).toHaveText(
    'An input that shows itshippingFee(2500, 0)',
  );
});

test('says what each version did to its input when only that differs', async ({ page }) => {
  await visit(page, logOf(escaped(3, 'leaderboard-page')));
  await show(page, 'leaderboard-page').click();
  await expect(page.locator('.label dt')).toHaveText([
    'This input would have caught it',
    'Old code',
    'New code',
    'Input after the old code',
    'Input after the new code',
    'What was wrong',
  ]);
});

test('input that looks like a page is only text', async ({ page }) => {
  const input = '"<img src=x onerror=hit()> in C++", "C++"';
  await visit(page, logOf(caught(3, 'match-count', input)));
  await show(page, 'match-count').click();
  await expect(page.locator('.label > div').first()).toHaveText(`Your inputcountMatches(${input})`);
  expect(await page.locator('.museum img').count()).toBe(0);
});

test('saved code that is no input is neither run nor shown', async ({ page }) => {
  const input = '(globalThis.hit = 1, 2500), 0); alert(1';
  await visit(page, logOf(caught(3, 'shipping-fee', input)));
  await show(page, 'shipping-fee').click();
  await expect(page.locator('.label > div').first()).toHaveText(
    'An input that shows itshippingFee(2500, 0)',
  );
  expect(await page.evaluate(() => 'hit' in globalThis)).toBe(false);
});

test('lists the latest first, with the count and the story of each', async ({ page }) => {
  await visit(page, SOME);
  await expect(page.locator('header p')).toHaveText(
    '2 caught, 1 escaped. Kept in this browser only.',
  );
  await expect(page.locator('.exhibit h2 + p')).toHaveText([
    'Caught in shift 9 on try 2.',
    'Escaped in shift 4. It cost $40,000.',
    'Caught in shift 3 on try 2.',
  ]);
});

test('a bug that nothing shows any more does not hang', async ({ page }) => {
  await visit(page, SOME, '?fixed=shipping-fee');
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect(page.locator('header p')).toHaveText(/^2 caught, 0 escaped\./);
});

test('the focus goes to the heading when the check takes the exhibit that has it', async ({
  page,
}) => {
  // The sandbox waits until the button has the focus.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/*.wasm', async (route) => {
    await held;
    await route.continue();
  });
  await visit(page, SOME, '?fixed=shipping-fee');
  await show(page, 'shipping-fee').focus();
  release();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('the focus stays when the check takes another exhibit', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/*.wasm', async (route) => {
    await held;
    await route.continue();
  });
  await visit(page, SOME, '?fixed=shipping-fee');
  await show(page, 'rate-limit').focus();
  release();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect(show(page, 'rate-limit')).toBeFocused();
});

test('one failure of the sandbox does not end the check', async ({ page }) => {
  // The first exhibit to be checked is the latest one. Its sandbox breaks, and the next one works.
  // A sandbox asks for its file a second time before it gives up.
  let requests = 0;
  await page.route('**/*.wasm', (route) => (requests++ < 2 ? route.abort() : route.continue()));
  await visit(page, SOME, '?fixed=shipping-fee');
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect(exhibit(page, 'rate-limit')).toBeVisible();
  problems = problems.filter((problem) => !/ERR_FAILED|wasm|ArrayBuffer/i.test(problem));
});

test('a picture that breaks takes only itself away', async ({ page }) => {
  await visit(page, SOME, '?pictures=broken');
  await expect(page.locator('.lanes')).toHaveCount(0);
  await expect(page.getByRole('listitem')).toHaveCount(3);
  await show(page, 'shipping-fee').click();
  await expect(page.locator('.label > div')).toHaveCount(4);
});

test('the empty museum says how it fills, and offers a shift only when there is one', async ({
  page,
}) => {
  await visit(page, null);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Nothing on the walls yet');
  await expect(page.locator('header p')).toHaveText('Kept in this browser only.');
  await expect(page.getByRole('button')).toHaveText(['Back to the report']);

  await page.goto('museum.html?start');
  await page.getByRole('button', { name: 'Start a shift' }).click();
  await page.getByRole('button', { name: 'Back to the report' }).click();
  expect(await page.evaluate(() => (window as unknown as { events: string[] }).events)).toEqual([
    'start',
    'leave',
  ]);
});

for (const [name, log, count] of [
  ['text that is no log', 'not a log', 0],
  ['a log from a newer version', '{"version":99,"seed":7,"entries":[]}', 0],
  [
    'damaged and unknown entries',
    logOf(null, 5, caught(1, 'long-gone'), escaped(1, 'booking-overlap'), escaped(2, 'seat-map')),
    1,
  ],
] as const) {
  test(`stays calm with ${name}`, async ({ page }) => {
    await visit(page, log);
    await expect(page.locator('.exhibit')).toHaveCount(count);
    await expect(page.locator('.bare')).toHaveCount(count ? 0 : 1);
  });
}

test('only reads what is saved', async ({ page }) => {
  await visit(page, SOME);
  const saved = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  const before = await saved();
  await show(page, 'location-count').click();
  await expect(page.locator('.label')).toBeVisible();
  expect(await saved()).toBe(before);
});

test('a bug from another tab is hung, and an open exhibit stays open', async ({ page }) => {
  await visit(page, SOME);
  await show(page, 'shipping-fee').click();
  await expect(page.locator('.label')).toBeVisible();
  const more = JSON.parse(SOME) as { entries: unknown[] };
  more.entries.push(escaped(10, 'seat-map'));
  await page.evaluate(
    ([key, text]) => {
      localStorage.setItem(key!, text!);
      dispatchEvent(new StorageEvent('storage', { key: key! }));
    },
    [KEY, JSON.stringify(more)],
  );
  await expect(page.getByRole('listitem')).toHaveCount(4);
  await expect(page.locator('.label')).toHaveCount(1);
  await show(page, 'seat-map').click();
  await expect(page.locator('.label')).toHaveCount(2);
});

test('when the sandbox breaks, everything hangs and a press tries again', async ({ page }) => {
  await page.route('**/*.wasm', (route) => route.abort());
  await visit(page, SOME);
  const card = exhibit(page, 'shipping-fee');
  await show(page, 'shipping-fee').click();
  await expect(card.getByRole('status')).toHaveText('The sandbox broke, not the code. Try again.');
  await expect(show(page, 'shipping-fee')).toBeFocused();
  await expect(page.locator('.label')).toHaveCount(0);
  await expect(page.getByRole('listitem')).toHaveCount(3);

  await page.unroute('**/*.wasm');
  await show(page, 'shipping-fee').click();
  await expect(card.locator('.label')).toBeVisible();
  // The browser reports the file that did not come. Nothing else may go wrong.
  problems = problems.filter((problem) => !/ERR_FAILED|wasm|ArrayBuffer/i.test(problem));
});

test('without the pictures, the result is there in words', async ({ page }) => {
  await visit(page, SOME, '?pictures=no');
  await expect(page.locator('.lanes')).toHaveCount(0);
  await show(page, 'shipping-fee').click();
  await expect(page.locator('.label > div')).toHaveText([
    /2500, 0/,
    'Old code0',
    'New code599',
    /./,
  ]);
});

test('works with the keyboard alone, and tells a screen reader what it shows', async ({ page }) => {
  await visit(page, SOME);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Back to the report' })).toBeFocused();
  await page.keyboard.press('Tab');
  const title = puzzles.find(({ id }) => id === 'rate-limit')!.title;
  const button = page.getByRole('button', { name: `Show how it broke ${title}`, exact: true });
  await expect(button).toBeFocused();
  const ring = await button.evaluate((element) => {
    const { outlineColor, outlineWidth } = getComputedStyle(element);
    return `${outlineWidth} ${outlineColor}`;
  });
  expect(ring).toBe('3px rgb(255, 255, 255)');

  await page.keyboard.press('Enter');
  await expect(exhibit(page, 'rate-limit').locator('.label')).toBeVisible();
  await expect(hide(page, 'rate-limit')).toBeFocused();
  // The lanes are a picture: the words are on the label, once.
  const heard = await exhibit(page, 'rate-limit').ariaSnapshot();
  expect(heard.match(/true, true, true, false/g)).toHaveLength(1);
  expect(heard).not.toContain('Item 4');
});

test('a press that has to wait says so, and then that the result is there', async ({ page }) => {
  let go = () => {};
  const waiting = new Promise<void>((resolve) => (go = resolve));
  await page.route('**/*.wasm', async (route) => {
    await waiting;
    await route.continue();
  });
  await visit(page, SOME);
  await show(page, 'rate-limit').click();
  const card = exhibit(page, 'rate-limit');
  await expect(card.getByRole('status')).toHaveText('Running both versions…');
  await expect(card.locator('.label')).toHaveCount(0);
  go();
  await expect(card.getByRole('status')).toHaveText('The input and what it did follow the button.');
  await expect(card.locator('.label')).toBeVisible();
});

for (const [width, columns, text] of [
  [1280, 2, '100%'],
  [1099, 1, '100%'],
  [768, 1, '100%'],
  [360, 1, '100%'],
  [1280, 1, '200%'],
  [768, 1, '200%'],
  [360, 1, '200%'],
] as const) {
  test(`fits ${width} px with text at ${text}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript((root) => {
      addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = root;
      });
    }, text);
    await visit(page, SOME);
    const frames = page.locator('.frame');
    const size = () => frames.first().evaluate((one) => [one.clientWidth, one.clientHeight]);
    const before = await size();
    for (const id of ['rate-limit', 'shipping-fee', 'location-count']) {
      await show(page, id).click();
      await expect(exhibit(page, id).locator('.label')).toBeVisible();
    }
    // The lanes part in the same frame, so nothing under them moves.
    expect(await size()).toEqual(before);
    const lefts = await frames.evaluateAll((all) =>
      all.map((one) => Math.round(one.getBoundingClientRect().left)),
    );
    expect(new Set(lefts).size).toBe(columns);
    const outside = await page.evaluate(() =>
      [...document.querySelectorAll('.museum *:not(.sr, svg *)')]
        .filter((one) => {
          const { left, right } = one.getBoundingClientRect();
          return left < 0 || right > innerWidth;
        })
        .map((one) => one.outerHTML.slice(0, 80)),
    );
    expect(outside).toEqual([]);
    for (const button of await page.getByRole('button').all()) {
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
}

test('nothing moves, with reduced motion or without', async ({ page }) => {
  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    await page.emulateMedia({ reducedMotion });
    await visit(page, SOME);
    await show(page, 'shipping-fee').click();
    await expect(page.locator('.lanes[data-state="split"]')).toHaveCount(1);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  }
});

test('forced colours keep the two frames apart', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await visit(page, SOME);
  const line = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((frame) => getComputedStyle(frame).borderTopStyle);
  expect(await line('.frame.caught')).toBe('solid');
  expect(await line('.frame.escaped')).toBe('double');
});

test('the same log gives the same page on every machine', async ({ browser, baseURL }) => {
  const pages: string[] = [];
  for (const [locale, timezoneId, time] of [
    ['en-US', 'UTC', '2026-01-01T00:00:00Z'],
    ['ar-EG', 'Pacific/Kiritimati', '2031-07-09T23:59:00Z'],
  ] as const) {
    const context = await browser.newContext({ baseURL: baseURL!, locale, timezoneId });
    const page = await context.newPage();
    await page.clock.setFixedTime(time);
    await visit(page, SOME);
    await show(page, 'rate-limit').click();
    await expect(page.locator('.label')).toBeVisible();
    pages.push((await page.locator('#root').innerHTML()).replace(/<p role="status".*?<\/p>/g, ''));
    await context.close();
  }
  expect(pages[0]).toBe(pages[1]);
});
