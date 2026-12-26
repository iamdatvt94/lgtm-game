import { expect, test, type Page } from '@playwright/test';
import type { JudgeRequest, JudgeResult } from '../../src/engine/types';

const identity = 'function f(x) { return x; }';

/** Judges all the inputs at once, as separate requests. An engine failure becomes `failed`. */
const judgeAll = (page: Page, inputs: string[], overrides: Partial<JudgeRequest> = {}) =>
  page.evaluate(
    (requests) =>
      Promise.all(
        requests.map((request) =>
          window.engine
            .judge(request)
            .catch((error: Error) => ({ kind: 'failed' as const, reason: error.message })),
        ),
      ),
    inputs.map((input) => ({
      fn: 'f',
      reference: identity,
      after: identity,
      accepts: 'function accepts() { return true; }',
      input,
      ...overrides,
    })),
  );

const judge = async (page: Page, input: string, overrides?: Partial<JudgeRequest>) =>
  (await judgeAll(page, [input], overrides))[0] as JudgeResult | { kind: 'failed'; reason: string };

/** Leaves the wrapper around the player's text, so the text decides what the wrapper returns. */
const breakOut = (expression: string) => `]))(), (() => (x => ${expression})([`;

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => 'engine' in window);
});

const recursion = {
  call: 'return f()',
  map: 'return [1].map(f)',
  sort: 'return [2, 1].sort(f)',
  replace: 'return "a".replace("a", f)',
  apply: 'return Reflect.apply(f, null, [])',
  bind: 'return f.bind()()',
  toString: 'return "" + { toString: f }',
  toJSON: 'return JSON.stringify({ toJSON: f })',
  toPrimitive: 'return +{ [Symbol.toPrimitive]: f }',
  getter: 'return { get x() { return f(); } }.x',
  iterator: 'return [...{ [Symbol.iterator]: f }]',
  proxy: 'return new Proxy({}, { get: f }).x',
  constructor: 'return new (class { constructor() { f(); } })()',
  generator: 'return [...(function* () { yield f(); })()]',
};

for (const [name, body] of Object.entries(recursion)) {
  test(`stops runaway recursion through ${name}`, async ({ page }) => {
    const after = `function f() { ${body}; }`;
    expect(await judge(page, '1', { after })).toMatchObject({
      kind: 'different',
      actual: { type: 'throw', message: 'InternalError: stack overflow' },
    });
    expect(await judge(page, `(() => { ${after} return f(); })()`)).toMatchObject({
      kind: 'invalid',
      reason: 'InternalError: stack overflow',
    });
    expect((await judge(page, '1')).kind).toBe('same');
  });
}

test('refuses deep nesting, however often it is sent', async ({ page }) => {
  const nested = '['.repeat(900) + ']'.repeat(900);
  const results = await judgeAll(page, Array<string>(150).fill(nested));
  expect(new Set(results.map(({ kind }) => kind))).toEqual(new Set(['invalid']));
  expect((await judge(page, '[[1]]')).kind).toBe('same');
});

test('survives repeated overflow in puzzle code', async ({ page }) => {
  const after = 'function f(x) { return "a".replace("a", () => f(x)); }';
  const results = await judgeAll(page, Array<string>(150).fill('1'), { after });
  expect(new Set(results.map(({ kind }) => kind))).toEqual(new Set(['different']));
  expect((await judge(page, '1')).kind).toBe('same');
});

test('survives deep values that are built instead of typed', async ({ page }) => {
  const results = await judgeAll(page, [
    '(() => { let a = []; for (let i = 0; i < 5000; i++) a = [a]; return a; })()',
    '(() => { let a = []; for (let i = 0; i < 5000; i++) a = [a]; return String(a); })()',
    'JSON.parse("[".repeat(5000))',
    'eval("[".repeat(5000))',
    '(() => {}).constructor("[".repeat(5000))',
    'new RegExp("(?:".repeat(5000))',
    '(() => { throw { message: { toString: 1, valueOf: 1 } }; })()',
    breakOut('"[".repeat(5e4)'),
    breakOut('"- ".repeat(5e4)'),
    '1',
  ]);
  expect(results.map(({ kind }) => kind)).toEqual([...Array<string>(9).fill('invalid'), 'same']);
});

test('checks hostile text quickly', async ({ page }) => {
  await judge(page, '1');
  const start = Date.now();
  const results = await judgeAll(
    page,
    [
      '"a".repeat(1e5)',
      '"\\\\\\"".repeat(5e4)',
      '"\\"" + "a".repeat(99999)',
      '"1".repeat(1e5)+"x"',
    ].map(breakOut),
  );
  expect(new Set(results.map(({ kind }) => kind))).toEqual(new Set(['invalid']));
  expect(Date.now() - start).toBeLessThan(2_000);
});

test('blames the player for a native loop in the input, and keeps the other requests', async ({
  page,
}) => {
  const hang = 'Array.prototype.indexOf.call({ length: 2 ** 53 - 1 }, 1)';
  const results = await judgeAll(page, ['1', hang, '2', '3']);
  expect(results.map(({ kind }) => kind)).toEqual(['same', 'invalid', 'same', 'same']);
});

test('does not blame the player when the changed function hangs', async ({ page }) => {
  const after = 'function f() { return [].indexOf.call({ length: 2 ** 53 - 1 }, 1); }';
  expect((await judge(page, '1', { after })).kind).toBe('failed');
  expect((await judge(page, '1')).kind).toBe('same');
});

test('gives no verdict on a regular expression that only the wall clock can stop', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const hang = '/(a*){300000}b/.test("a")';
  expect(await judge(page, hang)).toEqual({
    kind: 'invalid',
    reason: 'That input takes too long to build.',
  });
  for (const field of ['accepts', 'reference', 'after'] as const) {
    const name = field === 'accepts' ? 'accepts' : 'f';
    const code = `function ${name}() { return ${hang}; }`;
    expect(await judge(page, '1', { [field]: code })).toEqual({
      kind: 'failed',
      reason: 'The sandbox stopped responding.',
    });
  }
  expect((await judge(page, '1')).kind).toBe('same');
});

test('waits for a slow first load', async ({ page }) => {
  await page.route('**/*.wasm', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    await route.continue();
  });
  expect((await judge(page, '1')).kind).toBe('same');
});

test('recovers from a failed load', async ({ page }) => {
  await page.route('**/*.wasm', (route) => route.abort());
  expect((await judge(page, '1')).kind).toBe('failed');
  await page.unroute('**/*.wasm');
  expect((await judge(page, '1')).kind).toBe('same');
});
