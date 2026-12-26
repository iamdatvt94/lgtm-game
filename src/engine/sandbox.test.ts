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
