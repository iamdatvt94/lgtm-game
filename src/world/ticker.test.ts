import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createTicker, type Pace } from './ticker';

/** Milliseconds from asking for a frame to getting it. */
let lag = 16;
let hidden = false;
let changed: () => void;
/** What the browser says about the canvas: at first in any case, then whenever it changes. */
let report: (isIntersecting: boolean) => void;

beforeEach(() => {
  lag = 16;
  hidden = false;
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, lag));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  vi.stubGlobal('IntersectionObserver', class {
    constructor(run: (entries: { isIntersecting: boolean }[]) => void) {
      report = (isIntersecting) => run([{ isIntersecting }]);
    }
    observe() {}
    disconnect() {}
  }); // prettier-ignore
  vi.stubGlobal('document', {
    get hidden() {
      return hidden;
    },
    addEventListener: (_: string, listener: () => void) => (changed = listener),
    removeEventListener() {},
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function idling(ready: Promise<unknown> = Promise.resolve(), pace: Pace = 'idle') {
  const draw = vi.fn<(seconds: number) => Pace>(() => pace);
  const ticker = createTicker({} as HTMLCanvasElement, ready, draw);
  /** Frames drawn in this many milliseconds. */
  const during = async (time: number) => {
    draw.mockClear();
    await vi.advanceTimersByTimeAsync(time);
    return draw.mock.calls.length;
  };
  return { draw, ticker, during };
}

test('nothing is drawn, and no time passes, before it is ready', async () => {
  let settle = () => {};
  const { draw, ticker, during } = await idling(new Promise<void>((done) => (settle = done)));
  ticker.wake();
  expect(await during(1000)).toBe(0);
  expect(ticker.now()).toBe(0);
  settle();
  expect(await during(20)).toBe(1);
  expect(draw.mock.calls[0]![0]).toBeLessThan(0.05);
});

test('stopping before it is ready is final', async () => {
  let settle = () => {};
  const { ticker, during } = await idling(new Promise<void>((done) => (settle = done)));
  ticker.stop();
  settle();
  expect(await during(1000)).toBe(0);
});

test('a still picture is drawn once, however late the browser says it can be seen', async () => {
  const { ticker, during } = await idling(Promise.resolve(), 'still');
  expect(await during(100)).toBe(1);
  report(true);
  expect(await during(1000)).toBe(0);
  ticker.wake();
  expect(await during(1000)).toBe(1);
});

test('nothing is drawn while scrolled away, and what changed there is drawn on return', async () => {
  const { ticker, during } = await idling(Promise.resolve(), 'still');
  report(false);
  expect(await during(1000)).toBe(0);
  ticker.wake();
  expect(await during(1000)).toBe(0);
  report(true);
  expect(await during(1000)).toBe(1);
});

test('idling stops where every frame is slow, and events still draw', async () => {
  const { ticker, during } = await idling();
  expect(await during(1000)).toBeGreaterThan(8);
  lag = 60;
  await during(2000);
  expect(await during(2000)).toBe(0);
  lag = 16;
  ticker.wake();
  expect(await during(2000)).toBe(1);
});

test('hiccups with good frames between them do not stop it', async () => {
  const { during } = await idling();
  for (let round = 0; round < 6; round++) {
    lag = 400;
    await during(900);
    lag = 16;
    await during(700);
  }
  expect(await during(1000)).toBeGreaterThan(8);
});

test('time in a hidden tab does not count as slow', async () => {
  const { during } = await idling();
  for (let round = 0; round < 10; round++) {
    await during(17 + round * 9);
    hidden = true;
    changed();
    expect(await during(5000)).toBe(0);
    hidden = false;
    changed();
  }
  expect(await during(1000)).toBeGreaterThan(8);
});
