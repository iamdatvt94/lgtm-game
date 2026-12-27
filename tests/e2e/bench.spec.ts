import { expect, type CDPSession, type Locator, type Page } from '@playwright/test';
import {
  advanceTo,
  button,
  expectBalance,
  languages,
  missesFor,
  nextButton,
  now,
  onDesk,
  pressLate,
  probe,
  startShift,
  status,
  test,
  title,
  verdict,
  withoutWebGL,
} from './helpers';

const lanes = (page: Page) => page.locator('.lanes');
const field = (page: Page) => page.getByLabel('Try to break it');
const middle = async (target: Locator): Promise<[number, number]> => {
  const { x, y, width, height } = (await target.boundingBox())!;
  return [x + width / 2, y + height / 2];
};
const printing = (page: Page) => page.waitForSelector('.lanes[data-state=printing]');
const savedShift = (page: Page) => page.evaluate(() => JSON.stringify({ ...localStorage }));

// The bench is the same without 3D, and without a graphics card 3D takes the time of the bench.
test.beforeEach(({ page }) => withoutWebGL(page));

/** Everything on the page that could tell the result, for every frame until the print ends. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const seen: string[][] = [];
    Object.assign(window, { seen });
    const text = (selector: string) => document.querySelector(selector)?.textContent ?? '';
    const look = () => {
      const state = document.querySelector<HTMLElement>('.lanes')?.dataset.state ?? 'none';
      const slip = document.querySelector('[aria-label=Verdict]') ? 'slip' : '';
      const told = ['.funds', '#cost', '.note', '[role=status]', '.clues'].map(text);
      seen.push([state, ...told, slip]);
      requestAnimationFrame(look);
    };
    look();
  });
  return () =>
    page.evaluate(() =>
      (window as unknown as { seen: string[][] }).seen
        .filter(([state]) => state === 'printing')
        .map(([, ...told]) => told.join('|')),
    );
}

test('nothing tells a miss before the print ends', async ({ page }) => {
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  const during = await watch(page);
  await probe(page, miss!);
  await expectBalance(page, 248_000);
  const told = await during();
  expect(told.length).toBeGreaterThan(5);
  expect([...new Set(told)]).toHaveLength(1);
  expect(told[0]).not.toContain('The copies');
  expect(told[0]).toContain('$250,000');
  expect(told[0]).toContain('3 tries left');
  await expect(status(page)).toContainText('$2,000 charged. 2 tries left.');
});

test('nothing tells a proof before the lanes part', async ({ page }) => {
  await startShift(page);
  const balance = await advanceTo(page, 'bug');
  const puzzle = await onDesk(page);
  const during = await watch(page);
  await probe(page, puzzle.breakingInput!);
  await expect(verdict(page)).toBeVisible();
  const told = await during();
  expect(told.length).toBeGreaterThan(5);
  expect([...new Set(told)]).toHaveLength(1);
  expect(told[0]).not.toContain('The copies');
  expect(told[0]).not.toContain('slip');
  await expectBalance(page, balance + 20_000);
});

test('the result comes within a second and a half of the press', async ({ page }) => {
  await startShift(page);
  await advanceTo(page, 'bug');
  const puzzle = await onDesk(page);
  // The first run also starts the engine.
  await probe(page, puzzle.exampleInput);
  await expect(status(page)).toContainText('The copies match.');
  await expect(button(page, 'Run')).toBeEnabled();
  await field(page).fill(puzzle.breakingInput!);
  await page.evaluate(() => {
    addEventListener('keydown', () => performance.mark('press'), { once: true, capture: true });
    const watcher = new MutationObserver(async () => {
      if (!document.querySelector('[aria-label=Verdict]')) return;
      watcher.disconnect();
      // With the stamp and the lanes at rest.
      await new Promise(requestAnimationFrame);
      const moving = document.getAnimations().filter(({ effect }) => {
        const { target } = effect as KeyframeEffect;
        return !target?.closest('.world');
      });
      await Promise.all(moving.map(({ finished }) => finished));
      performance.mark('rest');
    });
    watcher.observe(document.body, { childList: true, subtree: true });
  });
  await field(page).press('Enter');
  await page.waitForFunction(() => performance.getEntriesByName('rest').length);
  const time = await page.evaluate(() => performance.measure('run', 'press', 'rest').duration);
  expect(time).toBeLessThan(1_500);
});

test('no press and no click of a screen reader decides during the print', async ({ page }) => {
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  // From inside the page, so that the clicks cannot come after the print.
  await page.evaluate(() => {
    const watcher = new MutationObserver(() => {
      if (!document.querySelector('.lanes[data-state=printing]')) return;
      watcher.disconnect();
      const buttons = document.querySelectorAll<HTMLButtonElement>('.bench button');
      buttons.forEach((one) => one.click());
      document.body.dataset.clicked = String(buttons.length);
    });
    watcher.observe(document.body, { subtree: true, attributeFilter: ['data-state'] });
  });
  await probe(page, miss!);
  await expectBalance(page, 248_000);
  await page.waitForTimeout(800);
  await expectBalance(page, 248_000);
  await expect(verdict(page)).toHaveCount(0);
  await expect(page.locator('body')).toHaveAttribute('data-clicked', '3');
});

for (const input of ['click', 'Enter'] as const) {
  test(`an early ${input} on Approve, made during the print, arrives late and decides nothing`, async ({
    page,
  }) => {
    await startShift(page);
    const puzzle = await onDesk(page);
    // The example changes nothing on the bench, so only the print itself locks the buttons.
    await probe(page, puzzle.exampleInput);
    await printing(page);
    const during = await now(page);
    await expect(status(page)).toContainText('The copies match.');
    await pressLate(page, button(page, 'Approve'), input, during);
    await page.waitForTimeout(700);
    await expect(verdict(page)).toHaveCount(0);
    await button(page, 'Approve').click();
    await expect(verdict(page)).toBeVisible();
  });
}

test('a held Enter on Run runs once', async ({ page }) => {
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  await field(page).fill(miss!);
  await page.waitForTimeout(600);
  await button(page, 'Run').focus();
  await page.evaluate(() => {
    let prints = 0;
    new MutationObserver((changes) => {
      for (const { target } of changes)
        if ((target as HTMLElement).dataset.state === 'printing') prints++;
      document.body.dataset.prints = String(prints);
    }).observe(document.body, { subtree: true, attributeFilter: ['data-state'] });
  });
  for (let repeat = 0; repeat < 75; repeat++) {
    await page.keyboard.down('Enter');
    await page.waitForTimeout(33);
  }
  await page.keyboard.up('Enter');
  await expectBalance(page, 248_000);
  expect(await page.locator('body').getAttribute('data-prints')).toBe('1');
  await expect(verdict(page)).toHaveCount(0);
});

test('a reload during the print of a miss charges it once', async ({ page }) => {
  await startShift(page);
  const puzzle = await onDesk(page);
  const [miss] = await missesFor(puzzle);
  await probe(page, miss!);
  await printing(page);
  await page.reload();
  await expect(title(page)).toHaveText(puzzle.title);
  await expectBalance(page, 248_000);
  await probe(page, miss!);
  await expect(status(page)).toContainText('You tried this before');
  await expectBalance(page, 248_000);
});

test('a reload during the print of a proof keeps it', async ({ page }) => {
  await startShift(page);
  const balance = await advanceTo(page, 'bug');
  await probe(page, (await onDesk(page)).breakingInput!);
  await printing(page);
  await page.reload();
  await expect(verdict(page)).toContainText('You broke it before the customers did.');
  await expectBalance(page, balance + 20_000);
});

test('Approve waits for its stamp, tells nothing before, and survives a reload', async ({
  page,
}) => {
  await startShift(page);
  const puzzle = await onDesk(page);
  const before = await savedShift(page);
  await page.waitForTimeout(600);
  await button(page, 'Approve').click();
  await expect(page.locator('.approval')).toBeVisible();
  await expect(verdict(page)).toHaveCount(0);
  await expectBalance(page, 250_000);
  expect(await savedShift(page)).not.toBe(before);
  await page.reload();
  await expect(verdict(page)).toBeVisible();
  await expectBalance(page, 250_000 + (puzzle.verdict === 'bug' ? -puzzle.incidentCost! : 5_000));
});

test('Approve does nothing when the window loses the focus under the press', async ({ page }) => {
  await startShift(page);
  await page.waitForTimeout(600);
  const box = (await button(page, 'Approve').boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await page.mouse.up();
  await page.waitForTimeout(800);
  await expect(verdict(page)).toHaveCount(0);
  // The next whole press counts, also from the keyboard.
  await page.keyboard.press('Enter');
  await expect(verdict(page)).toBeVisible();
});

for (const how of ['blocked', 'very slow']) {
  test(`with ${how} lanes the result shows as text`, async ({ page, problems }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/lanes-*.js', async (route) => {
      if (how === 'blocked') return route.abort();
      await held;
      await route.continue();
    });
    await startShift(page);
    const [miss] = await missesFor(await onDesk(page));
    await probe(page, miss!);
    await expect(page.locator('.note')).toContainText('No bug found, −$2,000.');
    await expect(page.locator('.full')).toContainText('Both versions');
    await expect(lanes(page)).toHaveCount(0);
    await expectBalance(page, 248_000);
    release();
    problems.length = 0;
  });
}

test('with a blocked file for the results the shift goes on', async ({ page, problems }) => {
  await page.route('**/outcomes-*.js', (route) => route.abort());
  await startShift(page);
  await page.waitForTimeout(600);
  await button(page, 'Block, no proof').click();
  await expect(verdict(page).getByRole('heading')).toBeFocused();
  await expectBalance(page, 240_000);
  await button(page, 'Next request').click();
  await expect(verdict(page)).toHaveCount(0);
  await expect(field(page)).toBeVisible();
  problems.length = 0;
});

test('a clue goes back into the field, also after a reload', async ({ page }) => {
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  await probe(page, miss!);
  await expectBalance(page, 248_000);
  await page.reload();
  const clue = page.getByRole('list', { name: 'Your clues' }).getByRole('button');
  await expect(clue).toContainText('both');
  await expect(clue).toHaveAttribute('aria-disabled', 'false');
  await field(page).fill('');
  await clue.click();
  await expect(field(page)).toHaveValue(miss!);
  await expect(field(page)).toBeFocused();
});

test('the reason of a refused input follows its sentence as the language joins them', async ({
  page,
}) => {
  await startShift(page);
  const told = [page.locator('.note'), page.locator('.bench > [role=status]')];
  for (const [code, run, sentence] of [
    ['en', 'Run', /^That input is not allowed\. No charge\. \S/],
    ['ja', '実行', /^その入力は使えない。費用なし。\S/],
  ] as const) {
    await page.locator('.language select').filter({ visible: true }).selectOption(code);
    await page.locator('#probe').fill('[');
    await button(page, run).click();
    // Not toHaveText, because it takes any number of spaces for one.
    for (const place of told)
      await expect.poll(() => place.evaluate((element) => element.textContent)).toMatch(sentence);
  }
});

test('empty and half-typed input is calm', async ({ page }) => {
  await startShift(page);
  for (const text of ['', '[1, ']) {
    await field(page).fill(text);
    await expect(page.locator('.drawn-input')).not.toBeEmpty();
    await expect(page.locator('.note')).toBeEmpty();
    await expect(status(page)).toBeEmpty();
  }
  await expect(field(page)).toHaveJSProperty('spellcheck', false);
  // This Enter accepts a word in an input method. The page leaves it alone, and starts no run.
  const enter = { key: 'Enter', isComposing: true, bubbles: true, cancelable: true };
  const isLeftAlone = await field(page).evaluate(
    (element, init) => element.dispatchEvent(new KeyboardEvent('keydown', init)),
    enter,
  );
  expect(isLeftAlone).toBe(true);
});

test('the bench is docked on a phone, and not on its side', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startShift(page);
  const place = () => page.locator('.bench').evaluate((node) => getComputedStyle(node).position);
  expect(['sticky', 'fixed']).toContain(await place());
  await expect(button(page, 'Run')).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Approve')).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 740, height: 360 });
  expect(['static', 'relative']).toContain(await place());

  // Nor with text so large that the dock would hide the code.
  await page.setViewportSize({ width: 360, height: 740 });
  await expect.poll(place).toBe('fixed');
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await expect.poll(place).not.toBe('fixed');
});

test('a kit file that never answers ends in a free run, and may still come', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/kit-*.js', async (route) => {
    await held;
    await route.continue();
  });
  await startShift(page);
  const [miss] = await missesFor(await onDesk(page));
  await probe(page, miss!);
  await expect(status(page)).toContainText('Running both versions…');
  await expect(status(page)).toContainText('The sandbox broke, not the code. No charge.', {
    timeout: 15_000,
  });
  await expectBalance(page, 250_000);

  // The next run does not wait again.
  await expect(button(page, 'Run')).toBeEnabled();
  const spoken = await page.evaluate(async () => {
    const status = document.querySelector(':not(.language) > [role=status]')!;
    const said: string[] = [];
    const observer = new MutationObserver(() => said.push(status.textContent!));
    observer.observe(status, { childList: true, characterData: true, subtree: true });
    document.querySelector<HTMLElement>('.run')!.click();
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    return said.filter(Boolean);
  });
  expect(spoken).toEqual([
    'Running both versions…',
    expect.stringContaining('The sandbox broke, not the code.'),
  ]);

  // The file comes now. The run that ended stays ended.
  release();
  await expect(button(page, 'Sound off')).toBeVisible();
  await page.waitForTimeout(1_500);
  await expect(status(page)).toContainText('The sandbox broke');
  await expectBalance(page, 250_000);
  await button(page, 'Run').click();
  await expectBalance(page, 248_000);
  await expect(button(page, 'Run')).toContainText('2 tries left');
});

test('with a kit file that never answers the player can still decide', async ({ page }) => {
  await page.route('**/kit-*.js', () => {});
  await startShift(page);
  await probe(page, '1');
  await expect(status(page)).toContainText('The sandbox broke', { timeout: 15_000 });
  await button(page, 'Block, no proof').click();
  await expect(verdict(page)).toBeVisible();
  await expectBalance(page, 240_000);
});

test('a double click on Approve during the print of a free result decides nothing', async ({
  page,
}) => {
  await startShift(page);
  await probe(page, (await onDesk(page)).exampleInput);
  await printing(page);
  const box = (await button(page, 'Approve').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  // The first click skips the rest of the print, so the second one comes after it.
  await page.waitForSelector('.lanes[data-state=match]');
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await page.waitForTimeout(800);
  await expect(verdict(page)).toHaveCount(0);
  await expectBalance(page, 250_000);
  await button(page, 'Approve').click();
  await expect(verdict(page)).toBeVisible();
});

test('Approve takes the same time for good and bad code', async ({ page }) => {
  const seen = new Set<string>();
  await page.clock.install();
  await startShift(page);
  while (seen.size < 2) {
    const puzzle = await onDesk(page);
    await expect(button(page, 'Approve')).toBeEnabled();
    // The clock of the page stands still, so the time does not depend on the speed of this computer.
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
    await button(page, 'Approve').click();
    await page.clock.runFor(519);
    await expect(page.locator('.approval')).toBeVisible();
    await expect(verdict(page)).toHaveCount(0);
    await page.clock.runFor(1);
    await expect(verdict(page)).toBeVisible();
    seen.add(puzzle.verdict);
    await page.clock.resume();
    await page.getByRole('button', { name: /^(Next request|End the shift|Face)/ }).click();
  }
});

for (const how of ['key', 'press'] as const) {
  test(`a ${how} during the stamp shows the result at once, and does nothing else`, async ({
    page,
  }) => {
    await page.clock.install();
    await startShift(page);
    await expect(button(page, 'Approve')).toBeEnabled();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
    await button(page, 'Approve').click();
    await page.clock.runFor(100);
    await expect(page.locator('.approval')).toBeVisible();
    await expect(verdict(page)).toHaveCount(0);
    // The same key or button that approved, still where it was.
    if (how === 'key') await page.keyboard.press('Enter');
    else await page.mouse.click(...(await middle(page.locator('.approval .stamp'))));
    await expect(verdict(page)).toBeVisible();
    const saved = await savedShift(page);
    // The click of a hurried player lands on the button of the next screen.
    await page.mouse.click(...(await middle(nextButton(page))));
    await page.clock.runFor(2_000);
    await expect(verdict(page)).toBeVisible();
    expect(await savedShift(page)).toBe(saved);
  });
}

test('a miss in another tab during a run is not charged twice', async ({ page, context }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/*.wasm', async (route) => {
    await held;
    await route.continue();
  });
  const other = await context.newPage();
  await withoutWebGL(other);
  await startShift(page);
  await other.goto('/');
  const [miss] = await missesFor(await onDesk(page));
  await probe(page, miss!);
  await expect(status(page)).toContainText('Running both versions…');
  await probe(other, miss!);
  await expectBalance(other, 248_000);
  await expectBalance(page, 248_000);
  release();
  await expect(status(page)).toContainText('You tried this before, so no charge.');
  await expectBalance(page, 248_000);
  await expectBalance(other, 248_000);
});

test('the first Tab leads to a link that skips to the input', async ({ page }) => {
  await startShift(page);
  await expect(button(page, 'Sound off')).toBeVisible();
  const link = page.getByRole('link', { name: 'Skip to the test bench' });
  await page.keyboard.press('Shift+Tab');
  await expect(button(page, 'Sound off')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(languages(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(link).toBeFocused();
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Enter');
  await expect(field(page)).toBeFocused();
});

test('the link that skips to the input can be seen without the kit', async ({ page, problems }) => {
  await page.route('**/kit-*.js', (route) => route.abort());
  await startShift(page);
  const link = page.getByRole('link', { name: 'Skip to the test bench' });
  await link.focus();
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect((await link.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  // The browser reports the file that did not come. Nothing else may go wrong.
  expect(problems.splice(0).filter((problem) => !/ERR_FAILED/.test(problem))).toEqual([]);
});

test('Back undoes the jump of the link', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await startShift(page);
  await page.getByRole('link', { name: 'Skip to the test bench' }).focus();
  await page.keyboard.press('Enter');
  await expect(field(page)).toBeFocused();
  await page.evaluate(() => scrollTo(0, 174));
  await page.goBack();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(title(page)).toBeVisible();
});

test('a result does not wait for a picture that never comes', async ({ page }) => {
  // A busy graphics card can keep the browser from starting the movement for seconds.
  await page.addInitScript(() => {
    document.startViewTransition = ((change: () => Promise<void>) => ({
      ready: new Promise(() => {}),
      skipTransition: () => void change(),
    })) as unknown as typeof document.startViewTransition;
  });
  await startShift(page);
  await advanceTo(page, 'bug');
  // Only a proof moves from the bench to its result.
  await probe(page, (await onDesk(page)).breakingInput!);
  await expect(verdict(page)).toBeVisible({ timeout: 3_000 });
});

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 360, height: 740 },
    screen: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
  });

  const dock = (page: Page) => page.locator('.bench');

  test('the end of the page is above the dock, also when a miss made it taller', async ({
    page,
  }) => {
    await startShift(page);
    const [miss] = await missesFor(await onDesk(page));
    const low = async () => (await dock(page).boundingBox())!.height;
    const before = await low();
    await probe(page, miss!);
    await expectBalance(page, 248_000);
    await expect.poll(low).toBeGreaterThan(before + 24);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const sheet = (await page.locator('.request').boundingBox())!;
    expect(sheet.y + sheet.height).toBeLessThanOrEqual((await dock(page).boundingBox())!.y);
  });

  test('the open keyboard leaves room for the code, and nothing else', async ({ page }) => {
    await startShift(page);
    await expect(button(page, 'Sound off')).toBeVisible();
    await field(page).tap();
    await expect(button(page, 'Approve')).toBeVisible();
    // As in Android: the window gets smaller, and the screen does not.
    await page.evaluate(() => {
      Object.defineProperty(visualViewport!, 'height', { value: 400, configurable: true });
      visualViewport!.dispatchEvent(new Event('resize'));
    });
    await expect(button(page, 'Approve')).toBeHidden();
    await expect(button(page, 'Run')).toBeVisible();
    // As in an iPhone: the window stays, so the dock moves up.
    expect((await dock(page).boundingBox())!.y).toBeLessThan(400);
    await page.evaluate(() => {
      Reflect.deleteProperty(visualViewport!, 'height');
      visualViewport!.dispatchEvent(new Event('resize'));
    });
    await expect(button(page, 'Approve')).toBeVisible();
  });

  test('a zoomed screen that shows the code is not covered by the dock', async ({ page }) => {
    await startShift(page);
    await expect(button(page, 'Sound off')).toBeVisible();
    const place = () => dock(page).evaluate((node) => getComputedStyle(node).position);
    const devtools = await page.context().newCDPSession(page);
    const zoom = (pageScaleFactor: number) =>
      devtools.send('Emulation.setPageScaleFactor', { pageScaleFactor });
    expect(await place()).toBe('fixed');
    await zoom(2);
    await expect.poll(place).not.toBe('fixed');
    await zoom(1);
    await expect.poll(place).toBe('fixed');
    // Whoever types keeps the field where it is.
    await field(page).focus();
    await zoom(2);
    await expect.poll(() => page.evaluate(() => visualViewport!.scale)).toBe(2);
    await page.waitForTimeout(300);
    expect(await place()).toBe('fixed');
  });

  /**
   * Touches the middle of `target` where the zoomed screen shows it. `tap` of Playwright waits in vain
   * while the page is zoomed.
   */
  async function touch(
    devtools: CDPSession,
    target: Locator,
    end: 'touchEnd' | 'touchCancel' = 'touchEnd',
  ) {
    const place = await target.evaluate((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      const { offsetLeft, offsetTop } = visualViewport!;
      return { x: x + width / 2 - offsetLeft, y: y + height / 2 - offsetTop };
    });
    await devtools.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [place] });
    await devtools.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] });
  }
  const zoomTo = async (page: Page, devtools: CDPSession, pageScaleFactor: number) => {
    await devtools.send('Emulation.setPageScaleFactor', { pageScaleFactor });
    await expect.poll(() => page.evaluate(() => visualViewport!.scale)).toBe(pageScaleFactor);
    // Long enough for the dock to hear of it.
    await page.waitForTimeout(300);
  };
  const isDocked = (page: Page) =>
    dock(page).evaluate((node) => getComputedStyle(node).position === 'fixed');

  test('zooming in on the dock keeps it, and its buttons take a press', async ({ page }) => {
    await startShift(page);
    await expect(button(page, 'Sound off')).toBeVisible();
    await expect(button(page, 'Approve')).toBeEnabled();
    const devtools = await page.context().newCDPSession(page);
    await touch(devtools, page.locator('.drawn-input'));
    await zoomTo(page, devtools, 2.5);
    expect(await isDocked(page)).toBe(true);
    const approve = button(page, 'Approve');
    await approve.evaluate((node) => node.scrollIntoView());
    await page.waitForTimeout(300);
    expect(await isDocked(page)).toBe(true);
    await touch(devtools, approve);
    await expect(verdict(page)).toBeVisible();
  });

  test('Run pressed with a finger does not hold the dock over the code', async ({ page }) => {
    await startShift(page);
    await probe(page, (await onDesk(page)).exampleInput);
    await expect(status(page)).toContainText(/no charge/i);
    const devtools = await page.context().newCDPSession(page);
    await touch(devtools, button(page, 'Run'));
    await expect(button(page, 'Run')).toBeFocused();
    await expect(button(page, 'Run')).toBeEnabled();
    // The start of a pinch or a pan. It is no press, so the focus stays on Run.
    await touch(devtools, title(page), 'touchCancel');
    await zoomTo(page, devtools, 2.5);
    expect(await isDocked(page)).toBe(false);
    await expect(button(page, 'Run')).toBeFocused();
  });

  test('the dock stays for the focus of a keyboard while zoomed', async ({ page }) => {
    await startShift(page);
    await expect(button(page, 'Sound off')).toBeVisible();
    await field(page).focus();
    await page.keyboard.press('Tab');
    await expect(button(page, 'Run')).toBeFocused();
    const devtools = await page.context().newCDPSession(page);
    await zoomTo(page, devtools, 2.5);
    expect(await isDocked(page)).toBe(true);
  });

  test('zooming with two fingers is not a keyboard', async ({ page }) => {
    await startShift(page);
    await expect(button(page, 'Sound off')).toBeVisible();
    await field(page).tap();
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
    await expect.poll(() => page.evaluate(() => visualViewport!.scale)).toBe(2);
    await page.waitForTimeout(300);
    await expect(button(page, 'Approve')).toBeVisible();
    const lift = () =>
      page.evaluate(() =>
        parseFloat(document.documentElement.style.getPropertyValue('--keyboard') || '0'),
      );
    expect(await lift()).toBeLessThan(2);
  });
});
