import { expect, type Page } from '@playwright/test';
import { LOG_KEY } from '../../src/game/logStorage';
import { MAX_NAME_LENGTH, NAME_KEY } from '../../src/game/name';
import {
  button,
  decideCorrectly,
  finishShift,
  languages,
  nextButton,
  onDesk,
  queueLength,
  startShift,
  test,
  title,
  withoutWebGL,
} from './helpers';

// The CI runner has no graphics card, and Chrome no longer falls back to software by itself. The
// other browser tests run there without WebGL, and so play the whole game with the cut-out.
if (process.env.CI) {
  test.use({
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  });
  test.describe.configure({ timeout: 180_000 });
}

// Decisions before shift 1 are not logged, so the day is fixed.
test.beforeEach(({ context }) => context.clock.install({ time: '2027-01-05T12:00:00Z' }));

const slot = (page: Page) => page.getByRole('region', { name: 'Your company' });
const picture = (page: Page) => slot(page).getByRole('img');
const facts = (page: Page) => slot(page).getByRole('listitem');
const in3D = (page: Page) => expect(slot(page).locator('.drawn')).toBeVisible({ timeout: 60_000 });
const asCutOut = (page: Page) => expect(slot(page).locator('svg')).toBeVisible();
const height = (page: Page) => slot(page).evaluate((node) => node.clientHeight);
const barName = (page: Page) => page.locator('.company');
const field = (page: Page) => page.getByLabel('Name your company');

test('a visitor meets their company in 3D and starts with one press', async ({ page }) => {
  await page.goto('/');
  await expect(title(page)).toHaveText('You are the last human code reviewer.');
  await in3D(page);
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(await height(page)).toBe(300);
  await button(page, 'Start the shift').click();
  await expect(title(page)).toBeFocused();
  await in3D(page);
  expect(await height(page)).toBe(page.viewportSize()!.height <= 760 ? 52 : 96);
});

test('the game can be played before the 3D code arrives', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/world-*.js', async (route) => {
    await held;
    await route.continue();
  });
  await startShift(page);
  await decideCorrectly(page);
  await asCutOut(page);
  // Playwright sometimes scrolls to reach the button Run, and nothing is drawn out of view.
  await page.evaluate(() => scrollTo(0, 0));
  release();
  await in3D(page);
  await expect(facts(page)).toHaveCount(2);
});

test('a decision reaches the picture only after it is in the log', async ({ page }) => {
  await startShift(page);
  await in3D(page);
  await expect(facts(page)).toHaveText(['All the lights are on.']);
  const before = await picture(page).getAttribute('aria-label');
  const { verdict } = await onDesk(page);
  await decideCorrectly(page);
  await expect(facts(page).last()).toHaveText(
    verdict === 'bug' ? '1 caught bug is on display.' : '1 good change has made it grow.',
  );
  await expect(picture(page)).not.toHaveAttribute('aria-label', before!);
  await expect(page.locator('canvas')).toHaveClass(
    'at-' + (verdict === 'bug' ? 'proof' : 'receipt'),
  );
  expect(await height(page)).toBe(130);
});

for (const [name, prepare] of [
  ['without WebGL', withoutWebGL],
  [
    'with the 3D file blocked',
    (page: Page) => page.route('**/world-*.js', (route) => route.abort()),
  ],
  [
    'with the whole strip blocked',
    (page: Page) => page.route('**/Company-*.js', (route) => route.abort()),
  ],
] as const) {
  test(`a full shift passes ${name}, and nothing moves`, async ({ page, problems }) => {
    test.setTimeout(process.env.CI ? 180_000 : 60_000);
    await prepare(page);
    await page.goto('/');
    expect(await height(page)).toBe(300);
    const top = (await title(page).boundingBox())!.y;
    // Longer than the page waits before it asks for the 3D code.
    await page.waitForTimeout(2500);
    expect((await title(page).boundingBox())!.y).toBe(top);
    if (!name.includes('strip')) {
      await asCutOut(page);
      await expect(facts(page)).toHaveText(['All the lights are on.']);
    }
    await button(page, 'Start the shift').click();
    await finishShift(page);
    await expect(button(page, 'Copy result')).toBeVisible();
    expect(await height(page)).toBe(220);
    await expect(page.getByText(/webgl|error|failed/i)).toHaveCount(0);
    // The browser itself reports a blocked file. Nothing else may go wrong.
    expect(problems.filter((problem) => !problem.includes('ERR_FAILED'))).toEqual([]);
    problems.length = 0;
  });
}

test('without WebGL the 3D code is not even downloaded', async ({ page }) => {
  await withoutWebGL(page);
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await page.goto('/');
  await asCutOut(page);
  await expect(slot(page).locator('svg text')).toHaveCSS('text-anchor', 'end');
  await page.waitForTimeout(2500);
  expect(asked.filter((url) => url.includes('/world-'))).toEqual([]);
});

test('a lost graphics context leaves a still picture, and the shift goes on', async ({ page }) => {
  await startShift(page);
  await in3D(page);
  const before = await height(page);
  await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
  });
  await expect(slot(page).locator('.drawn')).toHaveCount(0);
  await asCutOut(page);
  expect(await height(page)).toBe(before);
  await finishShift(page);
  await expect(slot(page)).toBeInViewport({ ratio: 1 });
  await expect(picture(page)).toHaveAttribute('aria-label', / at dawn\.$/);
});

test('with reduced motion the picture stands still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const count = { drawings: 0 };
    Object.assign(window, { count });
    const { clear } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.clear = function (mask) {
      if (mask & this.COLOR_BUFFER_BIT) count.drawings++;
      clear.call(this, mask);
    };
  });
  const drawings = () =>
    page.evaluate(() => (window as unknown as { count: { drawings: number } }).count.drawings);
  await page.goto('/');
  await in3D(page);
  await page.waitForTimeout(500);
  const drawn = await drawings();
  expect(drawn).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  expect(await drawings()).toBe(drawn);
  expect(
    await page.evaluate(
      () => document.getAnimations().filter((a) => a.playState === 'running').length,
    ),
  ).toBe(0);
});

for (const textSize of ['100%', '200%']) {
  test(`the bar, the intro and the longest name fit 360px with ${textSize} text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const fits = async () => {
      // Set by script, because the Content-Security-Policy blocks style elements.
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), textSize);
      const wide = await page.evaluate(() => {
        const inBar = [...document.querySelectorAll('.bar > *, .intro *')];
        return [
          document.documentElement.scrollWidth,
          Math.max(...inBar.map((node) => node.getBoundingClientRect().right)),
        ];
      });
      expect(wide[0]).toBe(360);
      expect(wide[1]).toBeLessThanOrEqual(360);
    };
    await page.goto('/');
    await field(page).fill('W'.repeat(MAX_NAME_LENGTH));
    await fits();
    expect(await height(page)).toBe(200);
    await button(page, 'Start the shift').click();
    await fits();
    await expect(slot(page)).toBeHidden();
    await expect(page.locator('.slips svg')).toHaveCount(queueLength);
    await decideCorrectly(page);
    await fits();
    expect(await height(page)).toBe(130);
  });
}

test('a short laptop shows the start button without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto('/');
  await expect(button(page, 'Start the shift')).toBeInViewport({ ratio: 1 });
  await button(page, 'Start the shift').click();
  expect(await height(page)).toBe(52);
});

test('the player names the company, as plain text, and can take the name back', async ({
  page,
}) => {
  await page.goto('/');
  const first = await barName(page).innerText();
  await expect(field(page)).toHaveValue(first);
  const name = '<img src=x onerror=alert(1)>';
  await field(page).fill(name);
  await expect(barName(page)).toHaveText(name);
  await expect(page.locator('img')).toHaveCount(0);
  await expect(picture(page)).toHaveAttribute('aria-label', `${name} at night.`);
  await page.reload();
  await expect(barName(page)).toHaveText(name);

  await field(page).fill('   ');
  await expect(barName(page)).toHaveText(first);
  await field(page).blur();
  await expect(field(page)).toHaveValue(first);
  expect(await page.evaluate((key) => localStorage.getItem(key), NAME_KEY)).toBeNull();
});

test('the field takes no more of a name than the company can have', async ({ page }) => {
  await page.goto('/');
  const longest = 'a'.repeat(32);
  await field(page).fill(longest);
  await field(page).press('End');
  await page.keyboard.type('bc');
  await expect(field(page)).toHaveValue(longest);
  await expect(field(page)).toHaveJSProperty('spellcheck', false);
  await expect(barName(page)).toHaveText(longest);
});

test('a new name reaches another tab', async ({ page, context }) => {
  const other = await context.newPage();
  // This is about storage, and drawing two companies without a graphics card takes minutes.
  await withoutWebGL(page);
  await withoutWebGL(other);
  await page.goto('/');
  await other.goto('/');
  await field(page).fill('Acme');
  await expect(barName(other)).toHaveText('Acme');
});

test('a reload keeps the same company, from the first visit', async ({ page }) => {
  await page.goto('/');
  const seed = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).seed as number, LOG_KEY);
  const [first, name] = [await seed(), await barName(page).innerText()];
  await startShift(page);
  await decideCorrectly(page);
  const words = await facts(page).allInnerTexts();
  await page.reload();
  await expect(facts(page)).toHaveText(words);
  await expect(barName(page)).toHaveText(name);
  expect(await seed()).toBe(first);
});

test('practice does not touch the company, nor repeat its old news', async ({ page }) => {
  await startShift(page);
  await finishShift(page);
  const words = await facts(page).allInnerTexts();
  const label = (await picture(page).getAttribute('aria-label'))!;
  expect(label).toMatch(/ at dawn\.$/);
  const unchanged = async () => {
    await expect(facts(page)).toHaveText(words);
    await expect(picture(page)).toHaveAttribute('aria-label', label);
  };
  await button(page, 'Practice in random order').click();
  await unchanged();
  while ((await onDesk(page)).verdict !== 'bug') {
    await decideCorrectly(page);
    await unchanged();
    await nextButton(page).click();
  }
  await button(page, 'Approve').click();
  await expect(page.getByText('Major outage')).toBeVisible();
  await unchanged();
});

test('names with every letter reach the roof, also after a reload', async ({ page }) => {
  await page.goto('/');
  await in3D(page);
  for (const name of ['Vercel', 'JQV']) {
    await field(page).fill('');
    await field(page).pressSequentially(name);
    await expect(barName(page)).toHaveText(name);
    // Long enough for the new sign to be drawn.
    await page.waitForTimeout(400);
    await in3D(page);
    await page.reload();
    await in3D(page);
    await expect(barName(page)).toHaveText(name);
  }
});

for (const [part, breakIt] of [
  [
    'drawing',
    () => {
      const broken = () => {
        throw new Error('broken on purpose');
      };
      Object.assign(WebGL2RenderingContext.prototype, { drawElements: broken, drawArrays: broken });
    },
  ],
  [
    'a change of size',
    () => {
      Object.defineProperty(document.querySelector('canvas'), 'width', {
        get: () => 1,
        set() {
          throw new Error('broken on purpose');
        },
      });
    },
  ],
] as const) {
  test(`when ${part} breaks the world, the game goes on with the cut-out`, async ({
    page,
    problems,
  }) => {
    await page.goto('/');
    await in3D(page);
    await page.evaluate(breakIt);
    await button(page, 'Start the shift').click();
    await expect(slot(page).locator('.drawn')).toHaveCount(0);
    await asCutOut(page);
    await expect(title(page)).toBeFocused();
    await decideCorrectly(page);
    await expect(facts(page)).toHaveCount(2);
    await nextButton(page).click();
    await expect(page.getByText(`Request 2 of ${queueLength}`)).toBeVisible();
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('broken on purpose');
    problems.length = 0;
  });
}

test('a name that is not allowed changes nothing, and an invisible one counts as none', async ({
  page,
}) => {
  await page.goto('/');
  const first = await barName(page).innerText();
  await field(page).fill('Acme');
  await field(page).fill('Ac\u0007me');
  await expect(barName(page)).toHaveText('Acme');
  await field(page).blur();
  await expect(field(page)).toHaveValue('Acme');
  expect(await page.evaluate((key) => localStorage.getItem(key), NAME_KEY)).toBe('Acme');

  await field(page).fill('x'.repeat(MAX_NAME_LENGTH - 1) + '🚀');
  await expect(barName(page)).toHaveText('x'.repeat(MAX_NAME_LENGTH - 1));
  await field(page).fill('\u200b\u2060');
  await expect(barName(page)).toHaveText(first);
});

test('the company reacts when storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await startShift(page);
  while ((await onDesk(page)).verdict !== 'bug') {
    await decideCorrectly(page);
    await nextButton(page).click();
  }
  await button(page, 'Approve').click();
  await expect(picture(page)).toHaveAttribute('aria-label', /Smoke is coming out of one room\.$/);
  await expect(facts(page).filter({ hasText: '1 outage has left a mark.' })).toHaveCount(1);
});

test('with forced colours the current slip still stands out from the page', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light' });
  await startShift(page);
  const [slip, paper] = await page.evaluate(() => [
    getComputedStyle(document.querySelector('.slips .now path')!).fill,
    getComputedStyle(document.body).backgroundColor,
  ]);
  expect(slip).not.toBe(paper);
});

test('a full shift needs only the keyboard', async ({ page }) => {
  await page.goto('/');
  await in3D(page);
  // The sound switch arrives after the first screen.
  await expect(button(page, 'Sound off')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(languages(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Sound off')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Start the shift')).toBeFocused();
  await page.keyboard.press('Enter');
  const tabTo = async (name: RegExp) => {
    const focused = page.locator(':focus');
    for (let presses = 0; presses < 12; presses++) {
      await page.keyboard.press('Tab');
      if (name.test(await focused.evaluate((node) => node.id || node.textContent!))) return;
    }
    throw new Error(`Tab never reaches ${name}`);
  };
  for (let request = 0; request < queueLength; request++) {
    await expect(title(page)).toBeFocused();
    const puzzle = await onDesk(page);
    await tabTo(/^probe$/);
    // Buttons and the form ignore the first half second of a screen, counted from its first frame.
    await expect(button(page, 'Run')).toBeEnabled();
    if (puzzle.verdict === 'bug') {
      await page.keyboard.press('ControlOrMeta+A');
      await page.keyboard.type(puzzle.breakingInput!);
      await page.keyboard.press('Enter');
    } else {
      await tabTo(/^Approve/);
      await page.keyboard.press('Enter');
    }
    await expect(nextButton(page)).toBeEnabled();
    await tabTo(/^(Next request|End the shift)$/);
    await page.keyboard.press('Enter');
  }
  await expect(button(page, 'Copy result')).toBeVisible();
  await expect(page.locator('.slips .good')).toHaveCount(queueLength);
});
