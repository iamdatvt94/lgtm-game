import { expect, test, type Page } from '@playwright/test';
import { SCENARIOS } from '../../src/ui/lanes/preview/scenarios';

const names = Object.keys(SCENARIOS);

let problems: string[];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('console', (message) => {
    // This also catches a style that the policy refuses.
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
});
test.afterEach(() => expect(problems).toEqual([]));

const events = (page: Page) =>
  page.evaluate(() => (window as unknown as { events: string[] }).events);
const lanes = (page: Page) => page.locator('.lanes');
const run = (page: Page) => page.getByRole('button', { name: 'Run' });

/** Text that leaves its drawing, or stands on another text of the same drawing. */
const collisions = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    for (const svg of document.querySelectorAll('.lanes div > svg, .sketch > svg')) {
      const name = svg.closest('section')!.dataset.scenario;
      const edge = svg.getBoundingClientRect();
      const texts = [...svg.querySelectorAll('text')].map((text) => ({
        text: text.textContent,
        box: text.getBoundingClientRect(),
      }));
      for (const [index, { text, box }] of texts.entries()) {
        if (box.left < edge.left - 1 || box.right > edge.right + 1) {
          found.push(`${name}: "${text}" leaves the paper`);
        }
        for (const other of texts.slice(index + 1)) {
          const wide = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left);
          const high = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top);
          // Boxes of letters are taller than the letters.
          if (wide > 2 && high > box.height / 2)
            found.push(`${name}: "${text}" on "${other.text}"`);
        }
      }
    }
    return found;
  });

test('each scenario ends in its own state', async ({ page }) => {
  await page.goto('lanes.html');
  for (const name of names) {
    const card = page.locator(`[data-scenario="${name}"]`);
    const state = SCENARIOS[name]!.result.kind === 'same' ? 'match' : 'split';
    await expect(card.locator('.lanes')).toHaveAttribute('data-state', state);
    const [old, now] = await card.evaluate((element) => {
      const paper = element.querySelector('.lanes div > svg')!.getBoundingClientRect();
      const lane = (isNew: boolean) =>
        [...element.querySelectorAll('.lanes [data-show] text:not(.place)')]
          .filter((one) => {
            const box = one.getBoundingClientRect();
            return box.top + box.height / 2 > paper.top + paper.height / 2 === isNew;
          })
          .map((one) => one.textContent)
          .join(' ');
      return [lane(false), lane(true)];
    });
    // Marks are shapes, so they have no text.
    if (old || now) expect(old === now, `${name}: ${old} | ${now}`).toBe(state === 'match');
  }
});

for (const [label, width, height, query] of [
  ['1280 px', 1280, 900, ''],
  ['a short laptop', 1280, 700, ''],
  ['360 px', 360, 740, ''],
  ['evidence at 1280 px', 1280, 900, '?size=evidence'],
  ['evidence at 360 px', 360, 740, '?size=evidence'],
] as const) {
  test(`fits ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`lanes.html${query}`);
    await expect(lanes(page).first()).toBeVisible();
    expect(await collisions(page)).toEqual([]);
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scroll).toBeLessThanOrEqual(width);
  });
}

test('fits the full width of the proof', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const name of names) {
    await page.goto(`lanes.html?size=evidence&only=${name}`);
    await expect(lanes(page)).toBeVisible();
    expect(await collisions(page)).toEqual([]);
  }
});

test('the lanes have the height of the design', async ({ page }) => {
  for (const [width, height, query, lane] of [
    [1280, 900, '', 44],
    [1280, 700, '', 35],
    [360, 740, '', 30],
    [1280, 900, '&size=evidence', 56],
    [360, 740, '&size=evidence', 34],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(`lanes.html?only=value-split${query}`);
    const box = await page.locator('rect.old').first().boundingBox();
    expect(box!.height).toBeCloseTo(lane, 0);
  }
});

for (const [width, font] of [
  [1280, 'the font of this system'],
  [360, 'the font of this system'],
  // As wide as the code font of most Linux systems.
  [1280, 'Courier New'],
  [360, 'Courier New'],
] as const) {
  test(`text at 200% fits ${width} px in ${font}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((code) => {
      addEventListener('DOMContentLoaded', () => {
        const { style } = document.documentElement;
        style.fontSize = '200%';
        if (code === 'Courier New') style.setProperty('--mono', `'${code}', monospace`);
      });
    }, font);
    await page.goto('lanes.html');
    const lane = await page.locator('rect.old').first().boundingBox();
    // On a phone the whole drawing grows as far as its columns still fit.
    expect(lane!.height).toBeGreaterThan(width === 1280 ? 87 : 38);
    expect(await collisions(page)).toEqual([]);
  });
}

for (const size of ['bench', 'evidence']) {
  test(`no empty strip under the lanes: ${size}`, async ({ page }) => {
    await page.goto(`lanes.html?only=value-split&size=${size}`);
    const height = (selector: string) =>
      page.locator(selector).evaluate((element) => element.getBoundingClientRect().height);
    const drawn = await height('.lanes-paper > svg');
    expect(await height('.lanes-paper')).toBeCloseTo(drawn, 1);
    expect(await height('.lanes')).toBeCloseTo(drawn, 1);
  });
}

test('forced colours keep the paper, the machine and the text on them', async ({ page }) => {
  await page.goto('lanes.html?only=marks-split&size=evidence');
  const colours = () =>
    page.evaluate(() => {
      const of = (selector: string, property: string) =>
        getComputedStyle(document.querySelector(selector)!).getPropertyValue(property);
      return [
        of('.lanes', 'background-color'),
        of('.sketch', 'background-color'),
        of('.lanes .place', 'fill'),
        of('rect.old', 'fill'),
        of('.sketch text', 'fill'),
        of('.lanes-key', 'color'),
        of('.lanes-key .yes', 'fill'),
        of('.lanes-key .no', 'stroke'),
      ];
    });
  const normal = await colours();
  await page.emulateMedia({ forcedColors: 'active' });
  expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
  expect(await colours()).toEqual(normal);
});

test('a new width lays the lanes out again', async ({ page }) => {
  await page.goto('lanes.html?only=marks-split');
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.locator('.lanes div > svg')).toHaveAttribute('viewBox', /^0 0 336 /);
  expect(await collisions(page)).toEqual([]);
});

test('the lanes print, then part, and keep their height', async ({ page }) => {
  await page.goto('lanes.html?only=list-split&play');
  await expect(lanes(page)).toHaveAttribute('data-state', 'blank');
  const height = (await lanes(page).boundingBox())!.height;
  await run(page).click();
  await expect(lanes(page)).toHaveAttribute('data-state', 'split');
  expect((await lanes(page).boundingBox())!.height).toBe(height);
  await expect.poll(() => events(page)).toEqual(['run', 'print 1', 'split', 'end']);
});

test('a match prints every item and does not part', async ({ page }) => {
  await page.goto('lanes.html?only=marks-match&play');
  await run(page).click();
  await expect(lanes(page)).toHaveAttribute('data-state', 'match');
  await expect.poll(async () => (await events(page)).at(-1)).toBe('end');
  expect(await events(page)).not.toContain('split');
  expect(await events(page)).toContain('print 4');
});

/** Makes printing last until something skips it. */
const freeze = (page: Page) =>
  page.addInitScript(() => {
    performance.now = () => 0;
  });

/** What one lane prints, from left to right, and where the frame of the difference stands. */
const printed = (page: Page, side: 'old' | 'new') =>
  page.evaluate((colour) => {
    const paper = [...document.querySelectorAll(`rect.${colour}`)].map((rect) =>
      rect.getBoundingClientRect(),
    );
    const top = Math.min(...paper.map((box) => box.top));
    const bottom = Math.max(...paper.map((box) => box.bottom));
    const found = [
      ...document.querySelectorAll('.lanes [data-show] :is(text:not(.place), .yes, .no, .hot)'),
    ]
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(({ box }) => (box.top + box.bottom) / 2 > top && (box.top + box.bottom) / 2 < bottom)
      .map(({ element, box }) => ({ element, x: (box.left + box.right) / 2 }));
    const hot = found.find(({ element }) => element.matches('.hot'))?.x;
    const items = found
      .filter(({ element }) => !element.matches('.hot'))
      .sort((a, b) => a.x - b.x)
      .map(({ element, x }) => {
        const text = element.matches('.yes') ? 'yes' : element.matches('.no') ? 'no' : '';
        const isHot = hot !== undefined && Math.abs(hot - x) < 2;
        return (isHot ? '*' : '') + (text || element.textContent!.replaceAll('\u00a0', ' '));
      });
    return items.join(' ');
  }, side);

for (const [name, old, now, place] of [
  ['marks-split', 'yes yes yes *no', 'yes yes yes *yes', 'Different from request 4'],
  [
    'list-split',
    '[ *[60, 150] [300, 360] ]',
    '[ *[60, 120] [120, 150] [300, 360] ]',
    'Different from item 1',
  ],
  ['list-shorter', '[ 1 2 *3 ]', '[ 1 2 ] *nothing', 'Different from item 3'],
  ['value-split', '9', '8', null],
  ['input-changed', 'Input still [3, 1]', 'Input now [1, 3]', null],
] as const) {
  test(`each lane prints its own version: ${name}`, async ({ page }) => {
    await page.goto(`lanes.html?only=${name}`);
    expect(await printed(page, 'old')).toBe(old);
    expect(await printed(page, 'new')).toBe(now);
    const label = page.locator('.place');
    if (place) await expect(label).toHaveText(place);
    else await expect(label).toHaveCount(0);
  });
}

test('very narrow marks are tall and low bars, and the label counts them', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('lanes.html?only=many-split');
  const heights = await page
    .locator('rect.yes')
    .evaluateAll((bars) => bars.map((bar) => Math.round(bar.getBoundingClientRect().height)));
  // The two marks that differ are drawn in full.
  expect(heights).toHaveLength(118);
  expect(new Set(heights)).toEqual(new Set([16, 3]));
  await expect(page.locator('.place')).toHaveText('Request 41');
});

/** Holds every animation at `time`. */
const hold = (page: Page, time: number) =>
  page.evaluate((now) => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = now;
    }
  }, time);

/** The parts of the lanes that can be seen now. */
const seen = (page: Page, selector: string) =>
  page.evaluate(
    (parts) =>
      [...document.querySelectorAll(`.lanes [data-show] :is(${parts})`)]
        .filter((one) => {
          for (let part = one.parentElement; part; part = part.parentElement) {
            if (getComputedStyle(part).opacity === '0') return false;
          }
          return true;
        })
        .map((one) => one.textContent!.replaceAll('\u00a0', ' ')),
    selector,
  );

test('a list that parts late starts to print as early as a match', async ({ page }) => {
  await freeze(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('lanes.html?only=long-list&play');
  await run(page).click();
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
  await hold(page, 119);
  expect(await seen(page, 'text')).toEqual([]);
  await hold(page, 121);
  expect((await seen(page, 'text')).sort()).toEqual(['"name-0"', '"name-0"', '[', '[']);
  // 35 ms for each item, so the eleventh is there at 505 ms.
  await hold(page, 504);
  const start = await seen(page, 'text');
  expect(start).not.toContain('"name-9"');
  expect(start).not.toContain('[…');
  await hold(page, 506);
  const end = await seen(page, 'text');
  expect(end).toContain('"other-10"');
  expect(end).toContain('[…');
  expect(end).not.toContain('"name-0"');
  await page.keyboard.press('Escape');
  await expect(lanes(page)).toHaveAttribute('data-state', 'split');
  expect(await seen(page, 'text')).not.toContain('"name-0"');
});

test('a late difference prints like a match until the lanes part', async ({ page }) => {
  await freeze(page);
  await page.setViewportSize({ width: 360, height: 740 });
  const early: string[][] = [];
  for (const name of ['long-list', 'long-list-match', 'long-text', 'long-text-match']) {
    await page.goto(`lanes.html?only=${name}&play`);
    await run(page).click();
    await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
    await hold(page, name.startsWith('long-list') ? 470 : 199);
    early.push((await seen(page, 'text')).sort());
  }
  expect(early[0]).toEqual(early[1]);
  expect(early[2]).toEqual(early[3]);
  expect(early[2]).toHaveLength(2);
});

test('the lanes say when a part of the result is not shown', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const [name, isCut] of [
    ['value-split', false],
    ['marks-split', false],
    ['list-shorter', false],
    ['long-list', true],
    ['long-text', true],
  ] as const) {
    await page.goto(`lanes.html?only=${name}`);
    await expect(page.locator('.lanes[data-cut]'), name).toHaveCount(isCut ? 1 : 0);
    await expect(lanes(page)).toBeVisible();
  }
});

test('long text is marked only when the lanes part', async ({ page }) => {
  await freeze(page);
  await page.goto('lanes.html?only=long-text&play');
  await run(page).click();
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
  await hold(page, 199);
  const before = await seen(page, 'text');
  expect(before).toEqual([before[0], before[0]]);
  expect(before[0]).toMatch(/^"abcdefghij/);
  expect(await seen(page, '.changed')).toEqual([]);
  await hold(page, 201);
  expect(await seen(page, '.changed')).toEqual(['old', 'new']);
  const after = await seen(page, 'text');
  expect(after).toEqual([expect.stringMatching(/ld end"$/), expect.stringMatching(/ew end"$/)]);
  await page.keyboard.press('Escape');
  await expect(lanes(page)).toHaveAttribute('data-state', 'split');
  expect(await seen(page, 'text')).toEqual(after);
  await expect(page.locator('.unmarked')).toHaveCount(0);
});

test('a new width goes on from the same moment', async ({ page }) => {
  await page.addInitScript(() => {
    const clock = Object.assign(window, { now: 0 });
    performance.now = () => clock.now;
    const { animate } = Element.prototype;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      animation.pause();
      return animation;
    };
  });
  await page.goto('lanes.html?only=marks-split&play');
  await run(page).click();
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
  await page.evaluate(() => Object.assign(window, { now: 250 }));
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.locator('.lanes-paper > svg')).toHaveAttribute('viewBox', /^0 0 336 /);
  const times = await page.evaluate(() => document.getAnimations().map((one) => one.currentTime));
  expect(new Set(times)).toEqual(new Set([250]));
  expect(await seen(page, '.yes, .no')).toHaveLength(4);
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
});

test('reduced motion that starts halfway ends the printing', async ({ page }) => {
  await freeze(page);
  await page.goto('lanes.html?only=marks-split&play');
  await run(page).click();
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(lanes(page)).toHaveAttribute('data-state', 'split');
  await expect.poll(() => events(page)).toEqual(['run', 'split', 'end']);
});

test('nothing on the paper tells the result before the lanes part', async ({ page }) => {
  await freeze(page);
  await page.goto('lanes.html?only=marks-split&play');
  await run(page).click();
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
  const at = (time: number) =>
    page.evaluate((now) => {
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = now;
      }
      const count = (selector: string) =>
        [
          ...document.querySelectorAll(
            `.lanes [data-show] ${selector}, .lanes ${selector}[data-show]`,
          ),
        ].filter((one) => getComputedStyle(one.closest('[data-show]')!).opacity === '1').length;
      const tops = [...document.querySelectorAll('rect.old')].map(
        (rect) => rect.getBoundingClientRect().top,
      );
      return {
        marks: count('.yes') + count('.no'),
        hot: count('.hot'),
        place: count('.place'),
        isJoined: Math.max(...tops) - Math.min(...tops) < 0.5,
      };
    }, time);
  expect(await at(119)).toEqual({ marks: 0, hot: 0, place: 0, isJoined: true });
  expect(await at(121)).toEqual({ marks: 2, hot: 0, place: 0, isJoined: true });
  expect(await at(439)).toEqual({ marks: 8, hot: 0, place: 0, isJoined: true });
  expect(await at(500)).toEqual({ marks: 8, hot: 2, place: 0, isJoined: false });
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
});

for (const how of ['a key', 'a press']) {
  test(`${how} skips to the end`, async ({ page }) => {
    await freeze(page);
    await page.goto('lanes.html?only=marks-split&play');
    await run(page).click();
    await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
    if (how === 'a key') {
      const input = page.getByRole('textbox');
      await input.focus();
      await page.keyboard.press('x');
      await expect(input).toHaveValue('x');
    } else {
      await page.locator('h2').click();
    }
    await expect(lanes(page)).toHaveAttribute('data-state', 'split');
    await expect(page.locator('.place')).toHaveCSS('opacity', '1');
    await expect.poll(() => events(page)).toEqual(['run', 'split', 'end']);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
}

test('the press that skips does nothing else', async ({ page }) => {
  await freeze(page);
  await page.goto('lanes.html?only=marks-split&play');
  const runs = async () => (await events(page)).filter((event) => event === 'run').length;
  const approve = page.getByRole('button', { name: 'Approve' });
  await run(page).click();

  await approve.hover();
  await page.mouse.down();
  await expect.poll(() => events(page)).toEqual(['run', 'split', 'end']);
  await page.mouse.up();
  expect(await events(page)).toEqual(['run', 'split', 'end']);
  await approve.click();
  expect((await events(page)).at(-1)).toBe('approve');

  await page.getByRole('textbox').focus();
  await page.keyboard.press('Enter');
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
  await page.keyboard.press('Enter');
  await expect(lanes(page)).toHaveAttribute('data-state', 'split');
  expect(await runs()).toBe(2);
  await page.keyboard.press('Enter');
  expect(await runs()).toBe(3);
});

test('another key does not end the press that skips', async ({ page }) => {
  await freeze(page);
  await page.goto('lanes.html?only=marks-split&play');
  const approve = page.getByRole('button', { name: 'Approve' });
  await run(page).click();
  await approve.hover();
  await page.mouse.down();
  await page.keyboard.press('Shift');
  await page.mouse.up();
  await expect.poll(() => events(page)).toEqual(['run', 'split', 'end']);

  await run(page).click();
  await approve.focus();
  await page.keyboard.down('Space');
  await page.keyboard.press('x');
  await page.keyboard.up('Space');
  await expect.poll(() => events(page)).toEqual(['run', 'split', 'end', 'run', 'split', 'end']);
  await approve.click();
  expect((await events(page)).at(-1)).toBe('approve');
});

for (const type of ['blur', 'pointercancel']) {
  test(`the page works again after a release that ends in ${type}`, async ({ page }) => {
    await freeze(page);
    await page.goto('lanes.html?only=marks-split&play');
    await run(page).click();
    // The press starts, but its release never arrives.
    await page.evaluate((name) => {
      const pointer = { pointerId: 77, bubbles: true };
      document.body.dispatchEvent(new PointerEvent('pointerdown', pointer));
      if (name === 'blur') window.dispatchEvent(new Event(name));
      else document.body.dispatchEvent(new PointerEvent(name, pointer));
    }, type);
    await page.getByRole('button', { name: 'Approve' }).click();
    expect((await events(page)).at(-1)).toBe('approve');
  });
}

/** Starts to print, and skips with a press whose release never arrives. */
const skipWithoutRelease = async (page: Page, press: 'key' | 'pointer') => {
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.goto('lanes.html?only=marks-split&play');
  await run(page).click();
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
  await page.evaluate((kind) => {
    const init = { bubbles: true, code: 'KeyA', key: 'a', pointerId: 7 };
    document.body.dispatchEvent(
      kind === 'key' ? new KeyboardEvent('keydown', init) : new PointerEvent('pointerdown', init),
    );
  }, press);
  await page.clock.runFor(20);
  await expect(lanes(page)).toHaveAttribute('data-state', 'split');
};
/** A click as a screen reader sends it: without a press before it. */
const approves = async (page: Page) => {
  const count = async () => (await events(page)).filter((event) => event === 'approve').length;
  const before = await count();
  await page.getByRole('button', { name: 'Approve' }).dispatchEvent('click');
  return (await count()) > before;
};

test('a lost key release blocks the page for a moment only', async ({ page }) => {
  await skipWithoutRelease(page, 'key');
  await page.clock.runFor(1_400);
  expect(await approves(page)).toBe(false);
  // The key is still down, so the time starts again.
  await page.evaluate(() =>
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, code: 'KeyA', repeat: true }),
    ),
  );
  await page.clock.runFor(1_400);
  expect(await approves(page)).toBe(false);
  await page.clock.runFor(200);
  expect(await approves(page)).toBe(true);
});

test('a lost pointer release blocks the page for ten seconds', async ({ page }) => {
  await skipWithoutRelease(page, 'pointer');
  await page.clock.runFor(9_900);
  expect(await approves(page)).toBe(false);
  await page.clock.runFor(200);
  expect(await approves(page)).toBe(true);
});

test('a second finger does not end the press that skips', async ({ page }) => {
  await freeze(page);
  await page.goto('lanes.html?only=marks-split&play');
  await run(page).click();
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
  const finger = (type: string, pointerId: number) =>
    page
      .getByRole('button', { name: 'Approve' })
      .dispatchEvent(type, { pointerId, bubbles: true, pointerType: 'touch' });
  await finger('pointerdown', 1);
  await finger('pointerdown', 2);
  await finger('pointerup', 2);
  await page.waitForTimeout(600);
  // The first finger still holds Approve. Its click must do nothing.
  await finger('pointerup', 1);
  expect(await approves(page)).toBe(false);
  expect(await approves(page)).toBe(true);
});

test('a press that outlives the window focus does not approve', async ({ page }) => {
  await freeze(page);
  await page.goto('lanes.html?only=marks-split&play');
  await run(page).click();
  await page.getByRole('button', { name: 'Approve' }).hover();
  await page.mouse.down();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(600);
  await page.mouse.up();
  await expect.poll(() => events(page)).toEqual(['run', 'split', 'end']);
  await page.getByRole('button', { name: 'Approve' }).click();
  expect((await events(page)).at(-1)).toBe('approve');
});

test('holding the Enter that runs does not skip', async ({ page }) => {
  await freeze(page);
  await page.goto('lanes.html?only=marks-split&play');
  await run(page).click();
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
  await page.evaluate(() => {
    const held = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true });
    document.body.dispatchEvent(held);
  });
  await expect(lanes(page)).toHaveAttribute('data-state', 'printing');
});

test('reduced motion shows the final state at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('lanes.html?only=marks-split&play');
  const seen = page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const paper = document.querySelector<HTMLElement>('.lanes')!;
        document
          .querySelector('form')!
          .addEventListener('submit', () =>
            requestAnimationFrame(() =>
              resolve(`${paper.dataset.state} ${document.getAnimations().length}`),
            ),
          );
      }),
  );
  await run(page).click();
  expect(await seen).toBe('split 0');
  await expect.poll(() => events(page)).toEqual(['run', 'split', 'end']);
});

test('the lanes are only a picture, and say nothing themselves', async ({ page }) => {
  await page.goto('lanes.html?only=marks-split');
  await expect(lanes(page)).toHaveAttribute('data-state', 'split');
  expect(await lanes(page).ariaSnapshot()).toBe('');
  const exposed = await page.evaluate(
    () =>
      [...document.querySelectorAll('svg')].filter((svg) => !svg.closest('[aria-hidden=true]'))
        .length,
  );
  expect(exposed).toBe(0);
});

test('strange text stays text', async ({ page }) => {
  await page.goto('lanes.html');
  await expect(lanes(page).first()).toBeVisible();
  await expect(page.locator('main img')).toHaveCount(0);
  const text = async (name: string) =>
    (await page.locator(`[data-scenario="${name}"] .lanes .out`).allTextContents()).join(' ');
  expect(await text('hostile')).toContain('<img');
  expect(await text('hostile')).toContain('\\u202e');
  expect(await text('strange')).toContain('\\u00a0');
  expect(await text('lookalike')).toContain('\\u0430');
});
