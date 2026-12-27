import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { later } from './later';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('document', { adoptedStyleSheets: [] });
  vi.stubGlobal(
    'CSSStyleSheet',
    class {
      replaceSync() {}
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const file = { css: '' };

/** How long `get` takes, and whether the file was there. */
async function ask(part: { get(): Promise<unknown> }) {
  const start = Date.now();
  const answer = part.get().then(
    (got) => got === file,
    () => false,
  );
  await vi.runAllTimersAsync();
  return { came: await answer, time: Date.now() - start };
}

test('only the first call waits long for a file that hangs, until it arrives', async () => {
  let arrive: (got: typeof file) => void = () => {};
  const part = later(() => new Promise<typeof file>((resolve) => (arrive = resolve)));
  expect(await ask(part)).toEqual({ came: false, time: 10_000 });
  expect(await ask(part)).toEqual({ came: false, time: 400 });
  arrive(file);
  expect(await ask(part)).toEqual({ came: true, time: 0 });
  expect(document.adoptedStyleSheets).toHaveLength(1);
});

test('a file that failed after a long wait gets a new try with the whole time', async () => {
  let fail = () => {};
  const load = vi.fn(
    () => new Promise<typeof file>((_, reject) => (fail = () => reject(new Error()))),
  );
  const part = later(load);
  await ask(part);
  fail();
  await vi.runAllTimersAsync();
  expect(await ask(part)).toEqual({ came: false, time: 10_000 });
  expect(load).toHaveBeenCalledTimes(2);
});
