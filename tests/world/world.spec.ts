import { expect, test as base, type Page } from '@playwright/test';
import { scenarios } from '../../src/world/preview/scenarios';

const MOST_CALLS = 50;
const MOST_TRIANGLES = 30_000;
const FRAME_BUDGET = 4;

/** Fails on uncaught errors, shader warnings, policy violations and requests to other sites. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) problems.push(message.text());
      });
      page.on('request', (request) => {
        if (new URL(request.url()).hostname !== 'localhost') problems.push(request.url());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

async function open(page: Page, size: 'strip' | 'panel' = 'strip'): Promise<void> {
  await page.goto(`?bare&size=${size}`);
  await page.waitForFunction(() => window.preview);
}

for (const size of ['strip', 'panel'] as const) {
  test(`every company and every reaction stays in budget as a ${size}`, async ({ page }, info) => {
    await open(page, size);
    const result = await page.evaluate(() => {
      const { canvas, createStage, scenarios, events } = window.preview;
      const stage = createStage(canvas, { ...scenarios.fresh, seed: 1 }, false);
      const { info, getContext } = stage.renderer;
      const gl = getContext.call(stage.renderer);
      const pixel = new Uint8Array(4);
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'unknown');
      const times: number[] = [];
      let calls = 0;
      let triangles = 0;
      let busiest = '';
      const draw = (name: string, now: number) => {
        const started = performance.now();
        stage.draw(now);
        // Reading a pixel back waits for the GPU to finish.
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        times.push(performance.now() - started);
        calls = Math.max(calls, info.render.calls);
        if (info.render.triangles > triangles) {
          triangles = info.render.triangles;
          busiest = name;
        }
      };
      for (const seed of [1, 2, 3]) {
        for (const [scenario, state] of Object.entries(scenarios)) {
          stage.setState({ ...state, seed });
          draw(scenario, 0);
          for (const [name, event] of Object.entries(events)) {
            stage.setState({ ...state, seed });
            stage.apply(event, 0);
            for (let now = 0; now < 3; now += 0.1) draw(`${seed} ${scenario} ${name}`, now);
          }
        }
      }
      stage.dispose();
      times.sort((a, b) => a - b);
      const at = (share: number) => times[Math.floor(times.length * share)]!;
      return { gpu, calls, triangles, busiest, frames: times.length, median: at(0.5), p95: at(0.95) };
    });
    info.annotations.push({ type: 'measured', description: JSON.stringify(result) });
    console.log(size, JSON.stringify(result));
    expect(result.calls).toBeLessThanOrEqual(MOST_CALLS);
    expect(result.triangles).toBeLessThanOrEqual(MOST_TRIANGLES);
    // A software renderer says nothing about the frame rate players get.
    if (!/swiftshader|llvmpipe|basic render/i.test(result.gpu)) {
      expect(result.median).toBeLessThan(FRAME_BUDGET);
    }
  }); // prettier-ignore
}

test('events and then the state show the same picture as the state alone', async ({ page }) => {
  test.slow();
  await open(page, 'panel');
  const different = await page.evaluate(() => {
    const { canvas, createStage, scenarios, events, after } = window.preview;
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d', { willReadFrequently: true })!;
    const picture = (stage: ReturnType<typeof createStage>) => {
      stage.draw(100);
      context.drawImage(canvas, 0, 0);
      return context.getImageData(0, 0, copy.width, copy.height).data;
    };
    /** GPUs round blended edges either way, so one step of 255 is not a difference. */
    const alike = (a: Uint8ClampedArray, b: Uint8ClampedArray) =>
      a.every((value, index) => Math.abs(value - b[index]!) <= 2);

    return Object.entries(scenarios).flatMap(([scenario, facts]) => {
      const start = { ...facts, seed: 6 };
      return Object.entries(events).flatMap(([name, event]) => {
        const told = createStage(canvas, start, false);
        told.apply(event, 0);
        told.draw(0.5);
        const next = after(start, event);
        const moved = told.setState({ ...next, decisions: [...next.decisions] });
        for (let frame = 0; frame < 3; frame++) picture(told);
        const settled = picture(told);
        told.dispose();
        const shown = createStage(canvas, next, false);
        // A driver may refine a new shader over the first few frames.
        const same = Array.from({ length: 6 }).some(() => alike(picture(shown), settled));
        shown.dispose();
        return same && !moved ? [] : [`${scenario} ${name}`];
      });
    });
  });
  expect(different).toEqual([]);
});

test('an act that interrupts another starts from the picture on screen', async ({ page }) => {
  await open(page, 'panel');
  const moved = await page.evaluate(() => {
    const { canvas, createStage, scenarios, events } = window.preview;
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d', { willReadFrequently: true })!;
    const stage = createStage(canvas, { ...scenarios['day-7'], seed: 8 }, false);
    const picture = (now: number) => {
      for (let frame = 0; frame < 4; frame++) stage.draw(now);
      context.drawImage(canvas, 0, 0);
      return context.getImageData(0, 0, copy.width, copy.height).data;
    };
    const changed = (a: Uint8ClampedArray, b: Uint8ClampedArray) =>
      a.filter((value, index) => Math.abs(value - b[index]!) > 24).length;
    stage.apply(events.caught, 0);
    const before = picture(0.8);
    stage.apply(events.miss, 0.8);
    const first = changed(before, picture(0.8));
    const later = changed(before, picture(1.1));
    stage.dispose();
    return { first, later };
  });
  console.log('interrupted', JSON.stringify(moved));
  expect(moved.later).toBeGreaterThan(1000);
  expect(moved.first).toBeLessThan(moved.later / 20);
});

test('the ends of a very wide strip are the colour of the page', async ({ page }) => {
  await page.setViewportSize({ width: 3440, height: 400 });
  await open(page);
  const ends = await page.evaluate(() => {
    const { canvas, createStage, scenarios } = window.preview;
    canvas.style.height = '96px';
    const stage = createStage(canvas, { ...scenarios.fresh, seed: 1 }, false);
    stage.draw(0);
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(canvas, 0, 0);
    const pixels = [0, copy.width - 1].flatMap((x) =>
      [0, copy.height >> 1, copy.height - 1].map((y) => [...context.getImageData(x, y, 1, 1).data]),
    );
    stage.dispose();
    return pixels;
  });
  for (const pixel of ends) expect(pixel).toEqual([0x24, 0x40, 0x3a, 255]);
});

test('every seed and every age looks different', async ({ page }) => {
  await open(page, 'panel');
  const pictures = await page.evaluate(() => {
    const { canvas, createStage, scenarios } = window.preview;
    const stage = createStage(canvas, { ...scenarios.fresh, seed: 1 }, true);
    return [1, 2, 3, 4].flatMap((seed) =>
      Object.values(scenarios).map((state) => {
        stage.setState({ ...state, seed });
        stage.draw(0);
        return canvas.toDataURL();
      }),
    );
  });
  expect(new Set(pictures).size).toBe(4 * Object.keys(scenarios).length);
});

test('creating and disposing over and over leaves nothing behind', async ({ page }) => {
  await open(page);
  const left = await page.evaluate(() => {
    const { canvas, createStage, scenarios } = window.preview;
    return Array.from({ length: 30 }, (_, seed) => {
      const stage = createStage(canvas, { ...scenarios['day-7'], seed }, false);
      stage.draw(0);
      stage.setState({ ...scenarios.wrecked, seed: seed + 1 });
      stage.draw(1);
      stage.dispose();
      const { geometries, textures } = stage.renderer.info.memory;
      return geometries + textures;
    });
  });
  expect(Math.max(...left)).toBe(0);
});

test('losing the graphics context stops the world and says so once', async ({ page }) => {
  await open(page);
  const lost = await page.evaluate(async () => {
    const { canvas, createWorld, scenarios } = window.preview;
    let count = 0;
    const world = createWorld(canvas, {
      state: { ...scenarios.fresh, seed: 1 },
      reducedMotion: false,
      onLost: () => count++,
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
    await new Promise((resolve) => setTimeout(resolve, 300));
    world.apply({ type: 'miss' });
    world.dispose();
    return { count, hidden: canvas.getAttribute('aria-hidden') };
  });
  expect(lost).toEqual({ count: 1, hidden: 'true' });
}); // prettier-ignore

test('a browser without WebGL gets an error to handle', async ({ page, problems }) => {
  await open(page);
  const message = await page.evaluate(() => {
    const { canvas, createWorld, scenarios } = window.preview;
    canvas.getContext = () => null;
    try {
      createWorld(canvas, { state: { ...scenarios.fresh, seed: 1 }, reducedMotion: false, onLost() {} });
      return 'no error';
    } catch (error) {
      return String(error);
    }
  });
  expect(message).toMatch(/WebGL/);
  problems.length = 0;
}); // prettier-ignore

test.describe('drawing only when there is something to see', () => {
  /** Frames drawn in one second. */
  const count = (page: Page) =>
    page.evaluate(async () => {
      const before = window.preview.drawn;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return window.preview.drawn - before;
    });

  test('idles slowly, and not at all when scrolled away', async ({ page }) => {
    await page.goto('?size=strip');
    await page.waitForTimeout(500);
    const idle = await count(page);
    expect(idle).toBeGreaterThan(5);
    expect(idle).toBeLessThanOrEqual(13);
    await page.evaluate(() => {
      document.body.classList.add('tall');
      scrollTo(0, 5000);
    });
    await page.waitForTimeout(200);
    expect(await count(page)).toBe(0);
  });

  test('reduced motion swaps pictures without a frame in between', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('?size=strip');
    await page.waitForTimeout(500);
    expect(await count(page)).toBe(0);
    const before = await page.evaluate(() => window.preview.drawn);
    await page.getByRole('button', { name: 'shipped-bug' }).click();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.preview.drawn)).toBe(before + 1);
  });
});
