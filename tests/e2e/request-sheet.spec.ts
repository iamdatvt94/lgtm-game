import { expect, type Page } from '@playwright/test';
import { button, finishShift, onDesk, startShift, test, verdict } from './helpers';

/** Selects the element and copies it with the keyboard, as a player would. */
async function copy(page: Page, selector: string) {
  await page.locator(selector).evaluate((node) => getSelection()!.selectAllChildren(node));
  await page.keyboard.press('ControlOrMeta+C');
  return page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const read = async (type: string) => (await item!.getType(type)).text();
    return { text: await read('text/plain'), html: await read('text/html') };
  });
}

test('copying the diff gives the new code only', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await startShift(page);
  await finishShift(page, async () => {
    const { before, after } = await onDesk(page);
    const { text, html } = await copy(page, '.diff');
    expect(text.replaceAll('\r', '').trimEnd()).toBe(after);

    const kept = new Set(after.split('\n'));
    const removed = before.split('\n').filter((line) => !kept.has(line));
    const pasted = await page.evaluate(
      (source) => new DOMParser().parseFromString(source, 'text/html').body.textContent,
      html,
    );
    for (const line of removed) expect(pasted).not.toContain(line);
    expect(pasted).not.toMatch(/Added:|Removed:/);
  });
});

test('changed lines are marked by a sign and by words', async ({ page }) => {
  await startShift(page);
  const { before, after } = await onDesk(page);
  const lines = page.getByRole('list', { name: 'Changes, line by line' }).getByRole('listitem');
  const read = (kind: string) =>
    lines.evaluateAll(
      (items, name) =>
        items.filter((item) => item.className === name).map((item) => item.textContent),
      kind,
    );

  const removed = await read('removed');
  const added = await read('added');
  const same = await read('same');
  expect(removed.length + added.length).toBeGreaterThan(0);
  for (const line of removed) expect(line).toMatch(/^−Removed: /);
  for (const line of added) expect(line).toMatch(/^\+Added: /);
  expect(removed.length + same.length).toBe(before.split('\n').length);
  expect(added.length + same.length).toBe(after.split('\n').length);
});

test('the request reads in the same order on every screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startShift(page);
  const { title, spec, message, agent } = await onDesk(page);
  const tops = async () => {
    const parts = ['h1', '.must', '.diff', '.says', '.rules'];
    const boxes = await Promise.all(
      parts.map((part) => page.locator(`.request > ${part}`).boundingBox()),
    );
    return boxes.map((box) => box!.y);
  };
  const phone = await tops();
  expect(phone).toEqual(phone.toSorted((a, b) => a - b));

  const lastRule = page.locator('.rules li').last();
  await expect(lastRule).toBeHidden();
  await page.getByText('Full rules').click();
  await expect(lastRule).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  await expect(lastRule).toBeVisible();
  const [, must, , says] = await tops();
  expect(says).toBe(must);

  const text = (await page.locator('.request').textContent())!;
  const order = [title, spec.split('\n')[0]!, `${agent}, the agent who wrote it`, message];
  const places = order.map((part) => text.indexOf(part));
  expect(places).not.toContain(-1);
  expect(places).toEqual(places.toSorted((a, b) => a - b));
});

test('a full shift breaks no rule of the strict Content-Security-Policy', async ({
  page,
  problems,
}) => {
  await page.addInitScript(() => {
    const violations: string[] = [];
    Object.assign(window, { violations });
    document.addEventListener('securitypolicyviolation', (event) =>
      violations.push(`${event.effectiveDirective} ${event.blockedURI}`),
    );
  });
  const violations = () =>
    page.evaluate(() => (window as unknown as { violations: string[] }).violations);

  await startShift(page);
  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(policy).not.toHaveAttribute('content', /unsafe-inline/);
  await finishShift(page);
  await expect(button(page, 'Copy result')).toBeVisible();
  await expect(verdict(page)).toHaveCount(0);
  expect(await violations()).toEqual([]);
  expect(problems).toEqual([]);

  // The listener works: a style element is what the policy must block.
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.textContent = 'body { color: red }';
    document.head.append(style);
  });
  await expect.poll(violations).toEqual(['style-src-elem inline']);
  problems.length = 0;
});
