import * as fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { loadQuickJS } from './quickjs';
import { judge } from './sandbox';
import type { JudgeRequest } from './types';

let quickjs: QuickJSWASMModule;
beforeAll(async () => {
  quickjs = await loadQuickJS();
});

const run = (input: string, overrides: Partial<JudgeRequest> = {}) =>
  judge(quickjs, {
    fn: 'f',
    reference: 'function f(x) { return x; }',
    after: 'function f(x) { return x; }',
    accepts: 'function accepts() { return true; }',
    input,
    ...overrides,
  });

/** Leaves the wrapper around the player's text, so the text decides what the wrapper returns. */
const breakOut = (expression: string) => `]))(), (() => (x => ${expression})([`;

const UNCHECKED =
  'The nesting of that input cannot be checked. Use fewer brackets, above all after a / or a template.';

describe('judge', () => {
  it('reports equal behaviour', () => {
    expect(run('[1, 2]')).toEqual({
      kind: 'same',
      input: '[1, 2]',
      expected: { type: 'return', value: '[1, 2]', args: '[[1, 2]]' },
    });
  });

  it.each([
    ['NaN and null', 'null', 'NaN'],
    ['0 and -0', '0', '-0'],
    ['undefined and null', 'undefined', 'null'],
    ['a missing key and undefined', '({})', '({ a: undefined })'],
  ])('distinguishes %s', (_name, expected, actual) => {
    const result = run('1', {
      reference: `function f() { return ${expected}; }`,
      after: `function f() { return ${actual}; }`,
    });
    expect(result.kind).toBe('different');
  });

  it('detects mutation of the arguments', () => {
    const result = run('[2, 1]', {
      reference: 'function f(x) { return [...x].sort(); }',
      after: 'function f(x) { return x.sort(); }',
    });
    expect(result.kind).toBe('different');
  });

  it('compares failures by kind, not by message', () => {
    const reference = 'function f() { throw new Error("a"); }';
    expect(run('1', { reference, after: 'function f() { throw new Error("b"); }' }).kind).toBe(
      'same',
    );
    expect(run('1', { reference }).kind).toBe('different');
  });

  it('stops infinite loops, even inside try/catch', () => {
    const result = run('1', {
      after: 'function f() { while (true) { try { for (;;); } catch {} } }',
    });
    expect(result).toMatchObject({ kind: 'different', actual: { type: 'timeout' } });
  });

  it('survives runaway memory and recursion', () => {
    expect(
      run('1', { after: 'function f() { const a = []; for (;;) a.push(new Array(1e5).fill(1)); }' })
        .kind,
    ).toBe('different');
    expect(run('1', { after: 'function f() { return f(); }' }).kind).toBe('different');
    expect(run('1').kind).toBe('same');
  });

  it.each([
    ['allows 32 MiB', 45, { type: 'return', value: '45' }],
    ['refuses more than 64 MiB', 85, { type: 'throw', message: 'InternalError: out of memory' }],
  ])('%s of memory, whatever the browser could give', (_name, count, expected) => {
    // One array takes 800 kB.
    const code = `function f() {
      const held = [];
      while (held.length < ${count}) held.push(new Array(1e5).fill(1));
      return held.length;
    }`;
    expect(run('1', { reference: code, after: code })).toMatchObject({ kind: 'same', expected });
  });

  it.each(['', '{', '1]; [2', '() => 1', 'for (;;);', '(() => { for (;;); })()'])(
    'treats %j as invalid or as plain arguments, never as a win',
    (input) => {
      expect(run(input).kind).not.toBe('different');
    },
  );

  it('keeps player input from tampering with the verdict', () => {
    const input =
      '(Object.is = () => false, JSON.stringify = () => "x", Array.prototype.join = () => "0", 1)';
    expect(run(input).kind).not.toBe('different');
  });

  it.each([
    '1]))(); ((x) => () => "[[2, 1]]; Array.prototype.map = () => 7")(([1',
    '(Array.prototype.join = () => "0]; Array.prototype.map = () => 7; [0", 1)',
    '(Array.prototype.join = () => "(Array.prototype.map = () => 7, [1])", [1])',
    '1]))(); (() => "[[1]].map(Array.prototype.map = () => 7)")(([1',
    '1]))(); (() => "[[1]], x = (Array.prototype.map = () => 7)")(([1',
    '1]))(); (() => "{ length: 1 }")(([1',
    '1]))(); (() => "[[1]")(([1',
  ])('does not let %j forge a proof', (input) => {
    const result = run(input, {
      reference: 'function f(x) { return [...x]; }',
      after: 'function f(x) { return x.map((y) => y); }',
      accepts: 'function accepts(x) { return Array.isArray(x) || "x must be a list"; }',
    });
    expect(result.kind).toBe('invalid');
  });

  it.each([
    '-0, NaN, -Infinity, 1e-7, 1e+21, 1.5, 12n, null, undefined, true',
    String.raw`"a\"]; f = 1 //\\", "\n\u2028😀"`,
    '{ a: [], "b c": {}, $d: { e: new Map([[1, new Set(["x"])]]) } }',
  ])('passes the values %s through unchanged', (input) => {
    const echo = 'function f(...args) { return args; }';
    const result = run(input, { reference: echo, after: echo });
    expect(result).toMatchObject({ kind: 'same' });
    if (result.kind !== 'same' || result.expected.type !== 'return') return;
    expect(result.expected.value).toBe(`[${result.input}]`);
    expect(run(result.input, { reference: echo, after: echo })).toEqual(result);
  });

  it('rejects huge values quickly', () => {
    expect(run('"x".repeat(1e6)').kind).toBe('invalid');
  });

  it.each([
    ['a long word', '"a".repeat(1e5)'],
    ['many escaped quotes', String.raw`"\\\"".repeat(5e4)`],
    ['an unterminated string', String.raw`"\"" + "a".repeat(99999)`],
    ['an unterminated string of escapes', String.raw`"\"" + "\\\"".repeat(49999)`],
    ['a long number', '"1".repeat(1e5)'],
    ['many minus signs', '"- ".repeat(5e4)'],
    ['many open brackets', '"[".repeat(1e5)'],
  ])('checks %s in linear time', (_name, expression) => {
    const start = performance.now();
    expect(run(breakOut(expression)).kind).toBe('invalid');
    expect(performance.now() - start).toBeLessThan(1_000);
  });

  it('passes only canonical text on, whatever the literal does', async () => {
    const calls = '{ [{ toString: []["pop"] }]: 1 }';
    expect(run(breakOut(JSON.stringify(`[${calls}]`)))).toMatchObject({
      kind: 'same',
      input: '{ undefined: 1 }',
    });

    const tokens = ['[', ']', '{ ', ' }', ', ', ': ', 'a: ', '-1', '1n', '"a"', '"__proto__"'];
    tokens.push('new Map(', 'new Set(', ')', 'toString: ', '["pop"]', '["constructor"]', 'NaN');
    await fc.assert(
      fc.property(fc.array(fc.constantFrom(...tokens), { maxLength: 9 }), (parts) => {
        const result = run(breakOut(JSON.stringify(`[${parts.join('')}]`)));
        if (result.kind === 'invalid') return;
        expect(run(result.input)).toMatchObject({ kind: result.kind, input: result.input });
      }),
      { seed: 1, numRuns: 500 },
    );
  });

  it.each([
    ['brackets', '['.repeat(900)],
    ['objects', '({a:'.repeat(60)],
    ['a block comment that looks like a string', `/* " */ ${'['.repeat(60)}`],
    ['a line comment that looks like a string', `// "\n${'['.repeat(60)}`],
    ['a line comment that a carriage return ends', `// "\r${'['.repeat(60)} "`],
    ['a line comment that a rare line break ends', `// "\u2028${'['.repeat(60)}`],
    ['closing brackets in strings', '[")", '.repeat(60)],
    ['closing brackets in block comments', '[/* ] */ '.repeat(60)],
    ['closing brackets in line comments', '[// ]\n'.repeat(60)],
  ])('refuses text nested too deeply behind %s', (_name, input) => {
    expect(run(input)).toEqual({ kind: 'invalid', reason: 'That input is nested too deeply.' });
  });

  it.each([
    ['a regular expression that looks like a string', `/"/, ${'['.repeat(60)} "`],
    ['a regular expression that looks like a comment', `/[/*]/, ${'['.repeat(60)} /* */`],
    ['an HTML comment that looks like a string', `<!-- "\n${'['.repeat(60)} "`],
    ['an HTML comment after a block comment', `/* */ --> "\n${'['.repeat(60)} "`],
    ['a rare line break that ends a comment', `//\u2028/"/, ${'['.repeat(60)}${']'.repeat(60)}//"`],
    ['a template that looks like a string', `\`"\`, ${'['.repeat(60)} "`],
    ['closing brackets in regular expressions', String.raw`[/\)/, `.repeat(60)],
    ['a division', `1 / 2, ${'[1], '.repeat(60)}`],
    ['a comment that does not end', `/* ${'['.repeat(60)}`],
  ])('says that it cannot check many brackets behind %s', (_name, input) => {
    expect(run(input)).toEqual({ kind: 'invalid', reason: UNCHECKED });
  });

  it('never lets deep code through, whatever comes before it', async () => {
    const tokens = ['/*', '*/', '//', '/', '*', '\\', '"', "'", '`', '<!--', '-->', '<', '!', '-'];
    tokens.push(
      '\n',
      '\r',
      '\u2028',
      '\u2029',
      '\u0085',
      '[',
      ']',
      '(',
      ')',
      '{',
      '}',
      '1',
      ',',
      ' ',
    );
    const text = (maxLength: number) =>
      fc.array(fc.constantFrom(...tokens), { maxLength }).map((parts) => parts.join(''));
    let reached = 0;
    await fc.assert(
      fc.property(text(8), text(3), (start, end) => {
        const deep = `${start}${'['.repeat(51)}globalThis.reached = true${']'.repeat(51)}${end}`;
        // QuickJS itself says whether the brackets were code. The text is short enough to be safe.
        const context = quickjs.newContext();
        context.evalCode(`[\n${deep}\n]`).dispose();
        const isCode = context.getProp(context.global, 'reached').consume(context.dump) === true;
        context.dispose();
        if (!isCode) return;
        reached++;
        expect(['That input is nested too deeply.', UNCHECKED]).toContain(
          (run(deep) as { reason?: string }).reason,
        );
      }),
      { seed: 1, numRuns: 2_000 },
    );
    expect(reached).toBeGreaterThan(100);
  }, 30_000);

  it.each([
    ['the deepest nesting', '['.repeat(49) + ']'.repeat(49)],
    ['many shallow lists', `[${'[1, 2], '.repeat(200)}]`],
    ['brackets and slashes in strings', `["${'('.repeat(60)}", '${'[/'.repeat(60)}']`],
    ['dates', `[${'["2024/01/02"], '.repeat(100)}]`],
    ['many lists after a block comment', `/* it's [ */ [${'[1], '.repeat(100)}]`],
    ['many lists after a line comment', `// it's [\n[${'[1], '.repeat(100)}]`],
    ['many lists with comments', `[${'[1 /* ( */], // {\n'.repeat(90)}]`],
  ])('accepts %s', (_name, input) => {
    expect(run(input).kind).toBe('same');
  });

  it('refuses a deep value that the text builds', () => {
    const input = '(() => { let a = []; for (let i = 0; i < 60; i++) a = [a]; return a; })()';
    expect(run(input).kind).toBe('invalid');
  });

  it.each([
    'eval',
    'Function',
    '(() => {}).constructor',
    '(async () => {}).constructor',
    '(function* () {}).constructor',
    '(async function* () {}).constructor',
  ])('cannot compile source text with %s', (compiler) => {
    expect(run(`(${compiler})("1")`)).toMatchObject({ kind: 'invalid' });
    expect(run(`typeof (${compiler}) === "undefined"`).kind).not.toBe('different');
  });

  it.each([
    '{ message: { toString: 1, valueOf: 1 } }',
    '{ message: "x", name: { toString: 1 } }',
    '{ toJSON() { throw 1; } }',
    'null',
    'Symbol("x")',
    'new Error("x".repeat(1e6))',
  ])('explains the thrown value %s briefly', (thrown) => {
    const result = run(`(() => { throw ${thrown}; })()`);
    expect(result.kind).toBe('invalid');
    if (result.kind === 'invalid') expect(result.reason.length).toBeLessThan(250);
  });

  it.each([
    ['a deep array', '(() => { let a = []; for (let i = 0; i < 5000; i++) a = [a]; return a; })()'],
    ['an empty string', '""'],
    ['a space', '" "'],
  ])('says something when the text throws %s', (_name, thrown) => {
    const reason = 'The code threw a value that is not an error.';
    expect(run(`(() => { throw ${thrown}; })()`)).toEqual({ kind: 'invalid', reason });
  });

  it('never reuses a module after it fails', async () => {
    const broken = {
      newRuntime() {
        throw new RangeError('Maximum call stack size exceeded');
      },
    } as unknown as QuickJSWASMModule;
    const before = await loadQuickJS();
    const request = { fn: 'f', reference: '', after: '', accepts: '', input: '1' };
    expect(judge(broken, request).kind).toBe('invalid');
    expect(await loadQuickJS()).not.toBe(before);
  });

  it('does not blame the player when the engine fails on puzzle code', () => {
    let calls = 0;
    const breaksLater = {
      newRuntime: () => {
        // The first two runtimes read the input.
        if (++calls > 2) throw new RangeError('Maximum call stack size exceeded');
        return quickjs.newRuntime();
      },
    } as unknown as QuickJSWASMModule;
    const request = { fn: 'f', reference: '', after: '', accepts: '', input: '1' };
    expect(() => judge(breaksLater, request)).toThrow(RangeError);
  });

  it('has no clock or time zone', () => {
    const after = 'function f() { return typeof Date; }';
    expect(run('1', { after })).toMatchObject({ actual: { value: '"undefined"' } });
  });

  it('explains input that is outside the spec', () => {
    const accepts = 'function accepts(x) { return x > 0 || "x must be positive"; }';
    expect(run('-1', { accepts })).toEqual({ kind: 'invalid', reason: 'x must be positive' });
    expect(run('1', { accepts }).kind).toBe('same');
  });

  it('exposes no host or network globals', () => {
    const after =
      'function f() { return [typeof fetch, typeof process, typeof self, typeof require].join(); }';
    const result = run('1', { after });
    expect(result).toMatchObject({
      actual: { value: '"undefined,undefined,undefined,undefined"' },
    });
  });
});
