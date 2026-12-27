import type { Page } from '@playwright/test';
import { scenarios } from '../../src/world/preview/scenarios';
import { expect, open, test } from './page';

const MOST_CALLS = 50;
const MOST_TRIANGLES = 30_000;
const FRAME_BUDGET = 4;

const NO_GPU = 'The CI runner has no GPU, so its frame rate says nothing about what players get.';

/** Draws every reaction of three companies at every age. */
function tour(page: Page, { step, timed }: { step: number; timed: boolean }) {
  return page.evaluate(
    ({ step, timed }) => {
      const { canvas, createStage, scenarios, events } = window.preview;
      const stage = createStage(canvas, { ...scenarios.fresh, seed: 1 }, false);
      const { info } = stage.renderer;
      const gl = stage.renderer.getContext();
      const pixel = new Uint8Array(4);
      // What is counted does not depend on the pixels, and in software they take minutes.
      if (!timed) stage.renderer.setSize(16, 4, false);
      const times: number[] = [];
      let calls = 0;
      let triangles = 0;
      let busiest = '';
      const draw = (name: string, now: number) => {
        const started = performance.now();
        stage.draw(now);
        // Reading a pixel back waits for the GPU to finish.
        if (timed) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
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
            for (let now = 0; now < 3; now += step) draw(`${seed} ${scenario} ${name}`, now);
          }
        }
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      stage.dispose();
      times.sort((a, b) => a - b);
      const at = (share: number) => times[Math.floor(times.length * share)]!;
      return { calls, triangles, busiest, frames: times.length, median: at(0.5), p95: at(0.95) };
    },
    { step, timed },
  );
}

for (const size of ['strip', 'panel'] as const) {
  test(`every company and every reaction stays in budget as a ${size}`, async ({ page }) => {
    await open(page, size);
    const step = process.env.CI ? 0.5 : 0.1;
    const { calls, triangles, busiest, frames } = await tour(page, { step, timed: false });
    console.log(size, JSON.stringify({ calls, triangles, busiest, frames }));
    expect(calls).toBeLessThanOrEqual(MOST_CALLS);
    expect(triangles).toBeLessThanOrEqual(MOST_TRIANGLES);
  });

  test.describe(() => {
    test.skip(!!process.env.CI, NO_GPU);
    test(`a frame is quick to draw as a ${size}`, async ({ page }) => {
      await open(page, size);
      const { frames, median, p95 } = await tour(page, { step: 0.1, timed: true });
      console.log(size, JSON.stringify({ frames, median, p95 }));
      expect(median).toBeLessThan(FRAME_BUDGET);
    });
  });
}

test('an act that interrupts another starts from the picture on screen', async ({ page }) => {
  await open(page, 'panel');
  const moved = await page.evaluate(() => {
    const { canvas, createStage, scenarios, events } = window.preview;
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d', { willReadFrequently: true })!;
    const start = { ...scenarios['day-7'], seed: 8 };
    const stage = createStage(canvas, start, false);
    const picture = (now: number) => {
      for (let frame = 0; frame < 4; frame++) stage.draw(now);
      context.drawImage(canvas, 0, 0);
      return context.getImageData(0, 0, copy.width, copy.height).data;
    };
    const changed = (a: Uint8ClampedArray, b: Uint8ClampedArray) =>
      a.filter((value, index) => Math.abs(value - b[index]!) > 24).length;
    const acts = [['caught', 0.8], ['blocked', 1], ['shipped-bug', 1.3], ['shipped-clean', 0.9]] as const; // prettier-ignore
    const seen = acts.map(([name, at]) => {
      stage.setState(start);
      picture(0);
      stage.apply(events[name], 0);
      const before = picture(at);
      stage.apply(events.miss, at);
      const first = changed(before, picture(at));
      const later = changed(before, picture(at + 0.3));
      return { name, first, later };
    });
    stage.dispose();
    return seen;
  });
  console.log('interrupted', JSON.stringify(moved));
  for (const { first, later } of moved) {
    expect(later).toBeGreaterThan(1000);
    expect(first).toBeLessThan(later / 20);
  }
});

test('paper and smoke in the air shrink away when another act interrupts', async ({ page }) => {
  await open(page);
  const seen = await page.evaluate(() => {
    const { canvas, createStage, scenarios, events } = window.preview;
    return Object.entries({ blocked: 1, 'shipped-bug': 1.3, 'shipped-clean': 0.9 } as const).map(
      ([name, at]) => {
        const start = { ...scenarios['day-7'], seed: 8 };
        const stage = createStage(canvas, start, false);
        const triangles = (now: number) => {
          stage.draw(now);
          return stage.renderer.info.render.triangles;
        };
        triangles(0);
        stage.apply(events[name as 'blocked'], 0);
        const before = triangles(at);
        stage.apply(events.probing, at);
        const [first, during, after] = [0, 0.1, 0.16].map((age) => triangles(at + age));
        stage.dispose();
        return { name, before, first, during, after };
      },
    );
  });
  console.log('in the air', JSON.stringify(seen));
  for (const { before, first, during, after } of seen) {
    expect(first).toBe(before);
    expect(during).toBeGreaterThan(after!);
  }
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

test('facts it cannot use neither throw nor leave anything behind', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(() => {
    const { canvas, createStage, createWorld, scenarios } = window.preview;
    const start = { ...scenarios['day-1'], seed: Number.NaN, health: Number.NaN };
    const stage = createStage(canvas, start, false);
    const repeated = stage.setState({ ...start });
    const { decisions } = scenarios['day-1'];
    for (const outcome of ['exploded', 'toString']) {
      const decision = { id: 'now/unknown', outcome: outcome as 'caught' };
      stage.apply({ type: 'decision', decision, health: 0.5 }, 0);
    }
    const kept = !stage.setState({ ...start, decisions: [...decisions] });
    const busy = stage.draw(0.1);
    stage.dispose();

    let listeners = 0;
    const { addEventListener, removeEventListener } = canvas;
    canvas.addEventListener = (...rest: Parameters<typeof addEventListener>) => {
      listeners++;
      addEventListener.apply(canvas, rest);
    };
    canvas.removeEventListener = (...rest: Parameters<typeof removeEventListener>) => {
      listeners--;
      removeEventListener.apply(canvas, rest);
    };
    let threw = false;
    try {
      const broken = { ...start, decisions: [null as never] };
      createWorld(canvas, { state: broken, reducedMotion: false, onLost() {} });
    } catch {
      threw = true;
    }
    return { repeated, kept, busy, threw, listeners };
  });
  expect(result).toEqual({ repeated: false, kept: true, busy: false, threw: true, listeners: 0 });
});

test('a company that arrives while shaders compile is waited for too', async ({ page }) => {
  test.skip(!!process.env.CI, 'Software rendering cannot compile without blocking.');
  await open(page);
  const linked = await page.evaluate(async () => {
    const { canvas, createStage, scenarios } = window.preview;
    let links = 0;
    const { linkProgram } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      links++;
      linkProgram.call(this, program);
    };
    /** Programs the first picture still has to compile while the page waits. */
    const first = async (change: (stage: ReturnType<typeof createStage>) => void) => {
      const stage = createStage(canvas, { ...scenarios.fresh, seed: 1 }, true);
      const ready = stage.prepare();
      change(stage);
      await ready;
      links = 0;
      stage.draw(0);
      stage.dispose();
      return links;
    };
    const same = await first(() => {});
    const moved = await first((stage) => stage.setState({ ...scenarios.fresh, seed: 2 }));

    const stage = createStage(canvas, { ...scenarios.fresh, seed: 1 }, true);
    const ready = stage.prepare();
    stage.setState({ ...scenarios.fresh, seed: 2 });
    stage.dispose();
    links = 0;
    await ready;
    return { extra: moved - same, afterDisposal: links };
  });
  expect(linked).toEqual({ extra: 0, afterDisposal: 0 });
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
    await page.waitForFunction(() => window.preview.drawn > 0);
    const idle = await count(page);
    // Without a GPU every idle frame is slow, and the world stops idling on purpose.
    if (!process.env.CI) expect(idle).toBeGreaterThan(5);
    expect(idle).toBeLessThanOrEqual(13);
    // The world stops when the browser reports that the canvas is out of view. On a busy computer that
    // report takes a while, and a frame before it is no fault. This observer is younger than the one
    // of the world, so it hears the same report right after it.
    const late = await page.evaluate(async () => {
      const { canvas } = window.preview;
      await new Promise<void>((resolve) => {
        new IntersectionObserver((entries) => {
          if (!entries.at(-1)!.isIntersecting) resolve();
        }).observe(canvas);
        document.body.classList.add('tall');
        scrollTo(0, 5000);
      });
      const before = window.preview.drawn;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return window.preview.drawn - before;
    });
    expect(late).toBe(0);
  });

  test('reduced motion swaps pictures without a frame in between', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('?size=strip');
    await page.waitForFunction(() => window.preview.drawn > 0);
    expect(await count(page)).toBe(0);
    const before = await page.evaluate(() => window.preview.drawn);
    await page.getByRole('button', { name: 'shipped-bug' }).click();
    await page.waitForFunction((least) => window.preview.drawn > least, before);
    expect(await count(page)).toBe(0);
    expect(await page.evaluate(() => window.preview.drawn)).toBe(before + 1);
  });
});
