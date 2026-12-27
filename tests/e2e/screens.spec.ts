import { expect, type Locator, type Page } from '@playwright/test';
import type { Result } from '../../src/game/shift';
import { puzzles } from '../../src/puzzles';
import { measureContrast } from './contrast';
import {
  button,
  finishShift,
  missesFor,
  nextButton,
  openAt,
  probe,
  proofOf,
  startShift,
  test,
  title,
  verdict,
  withoutWebGL,
} from './helpers';

/** The screens of the game on the windows that leave the least room, and in the colours they have. */

const bugs = puzzles.filter(({ verdict }) => verdict === 'bug');
const bug = bugs[0]!;
const clean = puzzles.find(({ verdict }) => verdict === 'clean')!;
const approved: Result = { decision: 'approved', misses: 0 };

/** The words that take the most room: a long input, and an input that the code changes too. */
const longest = bugs.reduce((one, other) =>
  other.breakingInput!.length > one.breakingInput!.length ? other : one,
);
const changesInput = async () => {
  for (const puzzle of bugs) {
    const result = await proofOf(puzzle, 2);
    if (result.decision === 'broken' && result.proof.mutation) return puzzle;
  }
  throw new Error('No puzzle has a bug that changes the input.');
};

// The 3D company has the same place as its cut-out, and is slow to draw without a graphics card.
test.beforeEach(({ page }) => withoutWebGL(page));

const expectTop = async (page: Page) => expect(await page.evaluate(() => scrollY)).toBe(0);

for (const [width, height] of [
  [360, 740],
  [1280, 600],
] as const) {
  test(`Next is on the first screen of a result at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const puzzle of new Set([bug, longest, await changesInput()])) {
      for (const result of [
        { decision: 'blocked', misses: 2 } as const,
        await proofOf(puzzle, 2),
      ]) {
        await openAt(page, puzzle, result);
        // The rows with what both versions did, and the lanes above them, take their room first.
        if (result.decision === 'broken') await expect(page.locator('.lanes')).toBeVisible();
        await expect(nextButton(page)).toBeInViewport({ ratio: 1 });
        await expectTop(page);
      }
    }
  });
}

/** `ratio` of it is on the screen, and nothing lies over it. Large text leaves parts of a pixel. */
const expectUncovered = async (target: Locator, ratio = 0.99) => {
  await expect(target).toBeInViewport({ ratio });
  const isCovered = await target.evaluate((node) => {
    const { x, y, height } = node.getBoundingClientRect();
    return [y + 4, y + height - 4].some(
      (line) => !node.contains(document.elementFromPoint(x + 8, line)),
    );
  });
  expect(isCovered).toBe(false);
};

for (const [width, height] of [
  [1366, 650],
  [1280, 600],
  [1280, 720],
  [1440, 900],
] as const) {
  test(`the bench is in view beside the code at ${width}x${height}, before and after misses`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const expectBench = async () => {
      await expect(page.getByLabel('Try to break it')).toBeInViewport({ ratio: 1 });
      for (const name of ['Run', 'Approve', 'Block, no proof'])
        await expect(button(page, name)).toBeInViewport({ ratio: 1 });
      await expectTop(page);
    };
    for (const puzzle of [bug, longest, clean]) {
      await openAt(page, puzzle);
      await expect(page.locator('.drawn-input svg')).toBeVisible();
      await expectBench();
      const misses = (await missesFor(puzzle)).slice(0, 2);
      for (const [index, miss] of misses.entries()) {
        await page.getByLabel('Try to break it').fill(miss);
        await expect(button(page, 'Run')).toBeEnabled();
        await page.keyboard.press('Enter');
        await expect(page.locator('.clues li')).toHaveCount(index + 1);
        await expect(button(page, 'Run')).toBeEnabled();
        await expectBench();
      }
      // The decision stays at the end of the bench, and nothing with the focus is under it.
      for (const clue of await page.locator('.clues button').all()) {
        await clue.focus();
        // The row scrolls sideways, so a part of a clue can be beside it.
        await expectUncovered(clue, 0.2);
      }
    }
  });
}

// The setting of the browser, which moves the limits of the layout too. A font size on the page does not.
for (const [font, width, height] of [
  [24, 1440, 900],
  [32, 1280, 600],
  [32, 1366, 650],
  [32, 1280, 720],
  [32, 1440, 900],
] as const) {
  test(`a browser font of ${font}px hides no control at ${width}x${height}`, async ({ page }) => {
    const devtools = await page.context().newCDPSession(page);
    const fontSizes = { standard: font, fixed: font };
    await devtools.send('Page.setFontSizes', { fontSizes });
    await page.setViewportSize({ width, height });
    await openAt(page, bug);
    const field = page.getByLabel('Try to break it');
    expect(
      await page.evaluate((em) => matchMedia(`(max-height: ${em}em)`).matches, height / font),
    ).toBe(true);
    await expect(page.locator('.drawn-input svg')).toBeVisible();
    // The player sees where to type, and at 24px also what to press.
    await expectUncovered(field);
    const controls = ['Run', 'Approve', 'Block, no proof'].map((name) => button(page, name));
    if (font === 24) for (const control of controls) await expectUncovered(control);
    for (const control of [field, ...controls]) {
      await control.focus();
      await expectUncovered(control);
    }
  });
}

test('the input grows with the text size, up to its limit', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openAt(page, bug);
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  const missing = () =>
    page.getByLabel('Try to break it').evaluate((node) => {
      const limit = parseFloat(getComputedStyle(node).maxHeight);
      return Math.min(node.scrollHeight, limit) - node.getBoundingClientRect().height;
    });
  await expect.poll(missing).toBeLessThanOrEqual(1);
});

test('a short laptop shows Run and both decisions, and after a miss the whole bench fits', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await openAt(page, bug);
  const expectControls = async () => {
    for (const name of ['Run', 'Approve', 'Block, no proof'])
      await expect(button(page, name)).toBeInViewport({ ratio: 1 });
  };
  await expect(page.locator('.drawn-input svg')).toBeVisible();
  await expectControls();
  await expectTop(page);
  await probe(page, (await missesFor(bug))[0]!);
  await expect(page.locator('.clues li')).toBeVisible();
  // The clue makes the bench taller. It stays beside the code while the page scrolls.
  await page.mouse.wheel(0, 400);
  await expectControls();
  await expect(page.locator('.lanes')).toBeInViewport({ ratio: 1 });
});

test('a reload of an outage starts at the top on a phone on its side', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await openAt(page, bug, approved);
  await expect(verdict(page).getByRole('heading', { level: 1 })).toBeFocused();
  await expectTop(page);
  await expect(page.locator('.funds')).toBeInViewport({ ratio: 1 });
});

// A browser that zooms a 1280x720 window to 200% gives the page this size.
test.describe('at 200% zoom', () => {
  test.use({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });

  test('nothing is wider than the page, and what has the focus is in view', async ({ page }) => {
    const expectFit = async () =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(640);
    const expectReach = async (name: string) => {
      const wanted = button(page, name);
      // Until the print has ended, the lanes above still take more room.
      await expect(wanted).toBeEnabled();
      // A button that was pressed has the focus already, and would not come into view again.
      await title(page).focus();
      await wanted.focus();
      await expect(wanted).toBeInViewport({ ratio: 1 });
    };

    await startShift(page);
    await expectFit();
    await openAt(page, longest);
    await probe(page, (await missesFor(longest))[0]!);
    await expect(page.locator('.clues li')).toBeVisible();
    await expectFit();
    for (const name of ['Run', 'Approve', 'Block, no proof']) await expectReach(name);
    for (const result of [approved, await proofOf(longest, 2)]) {
      await openAt(page, longest, result);
      await expectFit();
      await expectReach('Next request');
    }
    await nextButton(page).click();
    await finishShift(page);
    await expectFit();
    await expectReach('Copy result');
  });
});

for (const textSize of [1.5, 2]) {
  test(`with text at ${textSize * 100}% the drawing of the input has the width of a phone`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openAt(page, longest);
    // Set by script, because the Content-Security-Policy blocks style elements.
    await page.evaluate(
      (size) => (document.documentElement.style.fontSize = `${size * 100}%`),
      textSize,
    );
    const drawing = page.locator('.drawn-input svg');
    await expect.poll(async () => (await drawing.boundingBox())!.width).toBeGreaterThan(320);
    await probe(page, (await missesFor(longest))[0]!);
    await expect(page.locator('.clues li')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  });
}

for (const width of [360, 1280]) {
  test(`every text stands out from what is behind it at ${width}px`, async ({ page }) => {
    // Nothing is half way through a movement.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 800 });
    const expectContrast = async (screen: string) => {
      const { count, faint } = await measureContrast(page);
      expect.soft(faint, screen).toEqual([]);
      expect(count, screen).toBeGreaterThan(8);
    };

    await page.goto('/');
    await expect(button(page, 'Start the shift')).toBeVisible();
    await expectContrast('intro');

    await openAt(page, bug);
    await expect(page.locator('.drawn-input svg')).toBeVisible();
    for (const closed of await page.locator('summary').all()) await closed.click();
    await expectContrast('request');
    await probe(page, 'nonsense(');
    await expect(page.locator('.note')).toContainText('No charge');
    await expectContrast('refused input');
    for (const miss of await missesFor(bug)) {
      await probe(page, miss);
      await expect(page.locator('.note')).toContainText('No bug found');
      await expectContrast('miss');
    }

    await openAt(page, bug, await proofOf(bug, 2));
    await expect(page.locator('.lanes')).toBeVisible();
    await expectContrast('proof');

    const slips: [string, typeof bug, Result][] = [
      ['outage', bug, approved],
      ['blocked bug', bug, { decision: 'blocked', misses: 1 }],
      ['shipped', clean, approved],
      ['blocked clean change', clean, { decision: 'blocked', misses: 0 }],
    ];
    for (const [screen, puzzle, result] of slips) {
      await openAt(page, puzzle, result);
      if (screen === 'outage') await expect(page.locator('.lanes')).toBeVisible();
      await page.getByText('Read the change again').click();
      await expectContrast(screen);
    }

    await nextButton(page).click();
    await button(page, 'Approve').click();
    await nextButton(page).click();
    await expect(button(page, 'Copy result')).toBeVisible();
    await expectContrast('report');
  });
}
