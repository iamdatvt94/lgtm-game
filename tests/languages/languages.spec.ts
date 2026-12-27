import type { Page } from '@playwright/test';
import { test as anyErrors } from '@playwright/test';
import type { Result } from '../../src/game/shift';
import { puzzles } from '../../src/puzzles';
import { en } from '../../src/ui/languages/en';
import {
  button,
  missesFor,
  openAt,
  probe,
  proofOf,
  test,
  title,
  withoutWebGL,
} from '../e2e/helpers';
import { expectFits, expectTranslated } from './check-page';
import { longer } from './made-up';
import { expect } from '@playwright/test';

const LONG = 'Lẩñgest';
const list = (page: Page) => page.locator('.language select').filter({ visible: true });
const status = (page: Page) => page.locator('.language [role=status]').filter({ visible: true });
const html = (page: Page) => page.locator('html');

async function speak(page: Page, code: string) {
  await list(page).selectOption(code);
  await expect(html(page)).toHaveAttribute('lang', code);
}

/** What the browser prefers. Playwright's `locale` takes real languages only. */
const prefer = (page: Page, ...languages: string[]) =>
  page.addInitScript((wanted) => {
    Object.defineProperty(navigator, 'languages', { get: () => wanted });
  }, languages);

const phone = { width: 360, height: 740 };
const breaksOf = (verdict: string) => puzzles.find((puzzle) => puzzle.verdict === verdict)!;
const buggy = breaksOf('bug');
const clean = breaksOf('clean');

// The 3D company has tests of its own. On a busy computer its first picture can hold the page up for
// seconds, and a change of the language waits for that. The cut-out has the same texts.
for (const each of [test, anyErrors]) each.beforeEach(({ page }) => withoutWebGL(page));

test('the game starts in English, and the switch works with the keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await expect(title(page)).toHaveText(en.intro.title);
  const select = page.getByRole('combobox', { name: 'Language', exact: true });
  await expect(select.getByRole('option')).toHaveText(['English', LONG, 'Bẩre']);

  await select.focus();
  await page.keyboard.press('ArrowDown');
  if ((await select.count()) && (await html(page).getAttribute('lang')) === 'en')
    await page.keyboard.press('Enter');
  await expect(html(page)).toHaveAttribute('lang', 'qaa');
  await expect(page).toHaveTitle(longer(en.page.title));
  await expect(title(page)).toHaveText(longer(en.intro.title));
  await expect(page.getByRole('combobox', { name: longer('Language') })).toBeFocused();

  await page.reload();
  await expect(title(page)).toHaveText(longer(en.intro.title));
  await speak(page, 'en');
  await expect(page).toHaveTitle(en.page.title);
  await page.reload();
  await expect(title(page)).toHaveText(en.intro.title);
});

test('the intro offers a language that the browser prefers, in that language', async ({ page }) => {
  await prefer(page, 'fr-FR', 'qaa-FR', 'en-US');
  await page.goto('/');
  await expect(html(page)).toHaveAttribute('lang', 'en');
  const offer = button(page, `Plẩy in ${LONG}`);
  await expect(offer).toHaveAttribute('lang', 'qaa');
  await offer.press('Enter');
  await expect(html(page)).toHaveAttribute('lang', 'qaa');
  await expect(offer).toHaveCount(0);
  await expect(list(page)).toBeFocused();
  // English is a choice, too.
  await speak(page, 'en');
  await expect(offer).toHaveCount(0);
  await page.reload();
  await expect(title(page)).toHaveText(en.intro.title);
  await expect(offer).toHaveCount(0);
});

test('nothing is offered to someone who prefers English', async ({ page }) => {
  await prefer(page, 'en-GB', 'qaa');
  await page.goto('/');
  await expect(list(page)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Plẩy/ })).toHaveCount(0);
});

test('only the intro of a translation asks for better texts, and the link names no player', async ({
  page,
}) => {
  await openAt(page, buggy);
  await speak(page, 'qaa');
  const link = page.getByRole('link', { name: longer(en.language.suggest) });
  await expect(link).toHaveCount(0);

  await page.goto('/empty');
  await page.evaluate(() => localStorage.removeItem('lgtm.daily'));
  await page.goto('/');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noreferrer');
  const { origin, pathname, searchParams } = new URL((await link.getAttribute('href'))!);
  expect(origin + pathname).toBe('https://github.com/iamdatvt94/lgtm-game/issues/new');
  expect(Object.fromEntries(searchParams)).toEqual({
    template: 'translation.yml',
    title: '[qaa] ',
    language: `${LONG} (qaa)`,
  });
  await speak(page, 'en');
  await expect(page.locator('.translation')).toHaveCount(0);
});

test('a choice that does not exist is ignored', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lgtm.language', '../qaa'));
  await page.goto('/');
  await expect(title(page)).toHaveText(en.intro.title);
  await expect(html(page)).toHaveAttribute('lang', 'en');
});

for (const width of [360, 1280]) {
  test(`changing the language in the middle of a request keeps everything at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await openAt(page, buggy);
    const [miss] = await missesFor(buggy);
    await probe(page, miss!);
    await expect(page.getByText('2 tries left').filter({ visible: true }).first()).toBeVisible();
    await page.locator('#probe').fill('half of an inp');
    const save = () => page.evaluate(() => localStorage.getItem('lgtm.daily'));
    const before = await save();

    await list(page).focus();
    await speak(page, 'qaa');
    await expect(list(page)).toBeFocused();
    await expect(page.locator('#probe')).toHaveValue('half of an inp');
    await expect(page.locator('.clues button')).toHaveCount(1);
    await expect(title(page)).toHaveText(longer(buggy.title));
    await expect(page.getByText(longer('2 tries left')).first()).toBeVisible();
    expect(await save()).toBe(before);
    await expectTranslated(page);

    // The finding is the same one, in the other language.
    await page.locator('#probe').fill(buggy.breakingInput!);
    await button(page, longer(en.bench.run)).click();
    await expect(page.getByText(longer(en.verdict.broken.heading))).toBeVisible();
    await speak(page, 'en');
    await expect(page.getByText(en.verdict.broken.heading)).toBeVisible();
  });
}

test('a refused input is explained, and an unknown sentence stays English', async ({ page }) => {
  await openAt(page, buggy);
  await speak(page, 'qab');
  await probeIn(page, '[');
  const reason = page.locator('.bench [lang=en]').filter({ hasText: /[a-z]{3}.* .*[a-z]{3}/ });
  await expect(reason.filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(longer(en.bench.refused)).first()).toBeVisible();
  // A puzzle without a translation says that it is in English.
  await expect(page.getByText(longer(en.request.onlyEnglish))).toBeVisible();
  await expect(title(page)).toHaveAttribute('lang', 'en');
  await expectTranslated(page);

  await speak(page, 'qaa');
  await expect(page.getByText(longer(en.request.onlyEnglish))).toHaveCount(0);
  await expect(title(page)).toHaveAttribute('lang', 'qaa');
  await expectTranslated(page);
});

async function probeIn(page: Page, input: string) {
  await page.locator('#probe').fill(input);
  await page.getByRole('button', { name: /^(Run|⟦Run [^⟧]*⟧)$/ }).click();
}

anyErrors('a language that does not load leaves the game in English', async ({ page }) => {
  await page.route('**/qaa-*.js', (route) => route.abort());
  await page.goto('/');
  await list(page).selectOption('qaa');
  await expect(status(page)).toHaveText(en.language.failed(LONG));
  await expect(list(page)).toHaveValue('en');
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await button(page, en.intro.start).click();
  await expect(page.locator('#probe')).toBeVisible();

  // Another one still loads.
  await speak(page, 'qab');
  await expect(status(page).filter({ hasText: /./ })).toHaveCount(0);
});

anyErrors('a saved language that never comes does not hold the game back', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lgtm.language', 'qaa'));
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/qaa-*.js', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(title(page)).toHaveText(en.intro.title);
  await expect(button(page, en.intro.start)).toBeEnabled();
  // It is still wanted, so the page changes when it comes.
  release();
  await expect(html(page)).toHaveAttribute('lang', 'qaa');
});

test('another tab follows, and keeps its input', async ({ page, context }) => {
  await openAt(page, buggy);
  await page.locator('#probe').fill('12');
  const other = await context.newPage();
  await other.goto('/');
  await speak(other, 'qaa');
  await expect(html(page)).toHaveAttribute('lang', 'qaa');
  await expect(page.locator('#probe')).toHaveValue('12');
  await speak(page, 'en');
  await expect(html(other)).toHaveAttribute('lang', 'en');
});

for (const size of [phone, { width: 1280, height: 800 }]) {
  test.describe(`at ${size.width}px every text is translated and fits`, () => {
    test.use({ viewport: size });
    const check = async (page: Page) => {
      await expectTranslated(page);
      await expectFits(page);
    };

    test('on the intro', async ({ page }) => {
      await prefer(page, 'qab');
      await page.goto('/');
      await expect(page.getByRole('button', { name: /^Plẩy/ })).toBeVisible();
      await expectFits(page);
      await speak(page, 'qaa');
      await check(page);
    });

    // One test for each puzzle, because every page takes about a second, and more on a busy computer.
    for (const puzzle of puzzles) {
      test(`on the bench and on every result of ${puzzle.id}`, async ({ page }) => {
        const results: (Result | undefined)[] = [undefined];
        if (puzzle.verdict === 'bug') results.push(await proofOf(puzzle, 1));
        results.push({ decision: 'approved', misses: puzzle.verdict === 'bug' ? 2 : 1 });
        results.push({ decision: 'blocked', misses: 0 });
        for (const result of results) {
          await openAt(page, puzzle, result);
          await speak(page, 'qaa');
          await check(page);
        }
      });
    }

    test('on the bench, with a refused input and with misses', async ({ page }) => {
      const puzzle = puzzles.find(({ id }) => id === 'rate-limit')!;
      await openAt(page, puzzle);
      await speak(page, 'qaa');
      await probeIn(page, '[');
      await expect(page.getByText(longer(en.bench.refused)).first()).toBeVisible();
      await check(page);
      for (const [index, miss] of (await missesFor(puzzle)).entries()) {
        await probeIn(page, miss);
        // Without tries left, the field and the clues go.
        if (index < 2) await expect(page.locator('.clues button')).toHaveCount(index + 1);
        else await expect(page.getByText(longer(en.bench.spent)).first()).toBeVisible();
        await check(page);
      }
    });

    test('on the report and in the museum', async ({ page }) => {
      await page.goto('/');
      await speak(page, 'qaa');
      await page.locator('#visit').click();
      await expect(page.getByText(longer(en.museum.empty))).toBeVisible();
      await check(page);

      await openAt(page, buggy, await proofOf(buggy, 2));
      await speak(page, 'qaa');
      await button(page, longer(en.verdict.next)).click();
      await page.getByRole('button', { name: longer(en.bench.block) }).click();
      await button(page, longer(en.verdict.end)).click();
      await expect(page.locator('pre')).toBeVisible();
      await check(page);
      await page.locator('#visit').click();
      const show = page.getByRole('button', { name: longer(en.museum.show) }).first();
      await show.click();
      await expect(page.getByText(longer(en.museum.yourInput)).first()).toBeVisible();
      await check(page);
    });
  });
}

for (const [width, height] of [
  [1280, 600],
  [1366, 650],
] as const) {
  test(`a low window of ${width}x${height} shows Run and both decisions`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openAt(page, buggy);
    await speak(page, 'qaa');
    const expectControls = async () => {
      for (const name of [en.bench.run, en.bench.approve, en.bench.block])
        await expect(button(page, longer(name))).toBeInViewport({ ratio: 1 });
      await expectFits(page);
    };
    await expect(page.locator('.drawn-input svg')).toBeVisible();
    await expectControls();
    await probeIn(page, (await missesFor(buggy))[0]!);
    await expect(page.locator('.clues li')).toBeVisible();
    await page.mouse.wheel(0, 400);
    await expectControls();
  });
}

test('a right decision reads the same in the save, whatever the language', async ({ page }) => {
  await openAt(page, clean);
  await speak(page, 'qaa');
  await page.getByRole('button', { name: longer(en.bench.approve) }).click();
  await expect(page.getByText(longer(en.verdict.approvedClean.heading))).toBeVisible();
  const saved = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(saved).not.toContain('⟦');
});
