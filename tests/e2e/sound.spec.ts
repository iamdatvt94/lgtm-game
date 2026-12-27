import { expect, type Page } from '@playwright/test';
import {
  advanceTo,
  button,
  expectBalance,
  missesFor,
  onDesk,
  probe,
  startShift,
  test,
  verdict,
  withoutWebGL,
} from './helpers';

// 3D without a graphics card takes the time that these tests measure in.
test.beforeEach(({ page }) => withoutWebGL(page));

/** Notes, for each part of a sound that starts, what the page showed at that moment. */
const listen = (page: Page) =>
  page.addInitScript(() => {
    const heard: string[] = [];
    Object.assign(window, { heard });
    for (const { prototype } of [OscillatorNode, AudioBufferSourceNode]) {
      const start = prototype.start;
      prototype.start = function (this: AudioScheduledSourceNode, ...args: []) {
        const slip = document.querySelector('[aria-label=Verdict]') ? 'slip' : undefined;
        const lanes = document.querySelector<HTMLElement>('.lanes')?.dataset.state;
        heard.push(`${this instanceof OscillatorNode ? 'tone' : 'noise'} ${slip ?? lanes}`);
        return start.apply(this, args);
      };
    }
  });
const heard = (page: Page) =>
  page.evaluate(() => [...(window as unknown as { heard: string[] }).heard]);

test('sound is off until the player asks for it, and off again after a reload', async ({
  page,
}) => {
  await listen(page);
  await startShift(page);
  const [first, second] = await missesFor(await onDesk(page));
  await probe(page, first!);
  await expectBalance(page, 248_000);
  expect(await heard(page)).toEqual([]);

  await button(page, 'Sound off').click();
  await expect(button(page, 'Sound on')).toHaveAttribute('aria-pressed', 'true');
  await probe(page, second!);
  await expectBalance(page, 246_000);
  expect(await heard(page)).toContain('noise printing');
  // The two notes of a miss, and only when the print has ended.
  await expect
    .poll(async () => (await heard(page)).filter((one) => one.startsWith('tone')).slice(-2))
    .toEqual(['tone match', 'tone match']);

  await page.reload();
  await expect(button(page, 'Sound off')).toBeVisible();
});

test('no sound tells a decision before the page does', async ({ page }) => {
  await listen(page);
  await startShift(page);
  await advanceTo(page, 'bug');
  await button(page, 'Sound off').click();
  await page.waitForTimeout(600);
  expect(await heard(page)).toEqual([]);
  await button(page, 'Approve').click();
  await expect(verdict(page)).toBeVisible();
  await expect
    .poll(async () => (await heard(page)).join())
    .toBe(
      // The stamp is one tone and one noise. The incident is two tones, with the slip.
      'tone blank,noise blank,tone slip,tone slip',
    );
});

test('a browser that cannot make sound plays on in silence', async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['AudioContext', 'webkitAudioContext'])
      Object.defineProperty(window, name, { value: undefined });
  });
  await startShift(page);
  await button(page, 'Sound off').click();
  await expect(button(page, 'Sound off')).toHaveAttribute('aria-pressed', 'false');
  const [miss] = await missesFor(await onDesk(page));
  await probe(page, miss!);
  await expectBalance(page, 248_000);
});
