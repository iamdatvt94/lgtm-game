import { expect, open, test } from './page';

/**
 * Compares first frames byte for byte, which only a software renderer allows: a GPU driver may
 * round the first frame after an upload differently. A company lives through each event, and
 * another is created from the facts that event leaves.
 */
test('events and then the state show the same picture as the state alone', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, 'panel');
  const { gpu, cases, different } = await page.evaluate(() => {
    const { canvas, createStage, scenarios, events, after } = window.preview;
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d', { willReadFrequently: true })!;
    const picture = (stage: ReturnType<typeof createStage>) => {
      stage.draw(100);
      context.drawImage(canvas, 0, 0);
      return new Uint32Array(context.getImageData(0, 0, copy.width, copy.height).data.buffer);
    };
    const alike = (a: Uint32Array, b: Uint32Array) => a.every((pixel, index) => pixel === b[index]);

    /** Several events leave the same facts, and a stage is slow to create here. */
    const alone = new Map<string, Uint32Array>();
    const different: string[] = [];
    let gpu = '';
    let cases = 0;
    const compare = (
      scenario: 'day-1' | 'day-60',
      names: readonly (keyof typeof events)[],
      reducedMotion: boolean,
    ) => {
      const start = { ...scenarios[scenario], seed: 6 };
      const told = createStage(canvas, start, reducedMotion);
      const gl = told.renderer.getContext();
      const debug = gl.getExtension('WEBGL_debug_renderer_info')!;
      gpu = String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
      let next: Parameters<typeof after>[0] = start;
      names.forEach((name, index) => {
        told.apply(events[name], index / 2);
        told.draw(index / 2 + 0.4);
        next = after(next, events[name]);
      });
      const moved = told.setState({ ...next, decisions: [...next.decisions] });
      const settled = picture(told);
      told.dispose();
      const key = JSON.stringify([next, reducedMotion]);
      if (!alone.has(key)) {
        const shown = createStage(canvas, next, reducedMotion);
        alone.set(key, picture(shown));
        shown.dispose();
      }
      cases++;
      if (moved || !alike(alone.get(key)!, settled)) {
        different.push(`${scenario} ${names.join(', then ')}${reducedMotion ? ', reduced' : ''}`);
      }
    };

    for (const name of Object.keys(events) as (keyof typeof events)[]) {
      compare('day-1', [name], false);
      compare('day-60', [name], false);
      compare('day-1', [name], true);
    }
    compare('day-1', ['shipped-bug', 'miss'], false);
    compare('day-60', ['caught', 'blocked'], false);
    compare('day-60', ['shipped-clean', 'bankrupt'], false);
    return { gpu, cases, different };
  });
  console.log('same picture', gpu, cases);
  expect(gpu).toMatch(/swiftshader/i);
  expect(different).toEqual([]);
});

test('a world used before its shaders are ready ends in the right picture', async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const { canvas, createWorld, scenarios, events, after } = window.preview;
    const start = { ...scenarios['day-1'], seed: 3 };
    const next = after(start, events['shipped-bug']);
    const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
    const create = (state: typeof next) =>
      createWorld(canvas, { state, reducedMotion: true, onLost() {} });
    const picture = async (world: ReturnType<typeof create>) => {
      const before = window.preview.drawn;
      while (window.preview.drawn === before) await wait(20);
      // The browser takes a picture away once it is shown, so read one in the frame that draws it.
      world.resize();
      await new Promise(requestAnimationFrame);
      return canvas.toDataURL();
    };

    const shown = create(next);
    const alone = await picture(shown);
    const blank = document.createElement('canvas');
    blank.width = canvas.width;
    blank.height = canvas.height;
    const empty = alone === blank.toDataURL();
    shown.dispose();

    const told = create({ ...start, seed: 4 });
    told.setState(start);
    told.apply(events['shipped-bug']);
    const early = await picture(told);
    const drawn = window.preview.drawn;
    await wait(300);
    const more = window.preview.drawn - drawn;
    told.dispose();

    const gone = window.preview.drawn;
    create(start).dispose();
    await wait(500);
    return { same: early === alone, empty, more, late: window.preview.drawn - gone };
  });
  expect(result).toEqual({ same: true, empty: false, more: 0, late: 0 });
});
