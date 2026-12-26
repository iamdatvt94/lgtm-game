import { expect, it } from 'vitest';
import { compare } from './comparison';

const returns = (value: string, args = '[1]') => ({ type: 'return', value, args }) as const;

it('shows both sides', () => {
  expect(
    compare({ kind: 'different', input: '1', expected: returns('1'), actual: returns('2') }),
  ).toEqual({ input: '1', expected: '1', actual: '2' });
  expect(compare({ kind: 'same', input: '1', expected: returns('1') })).toEqual({
    input: '1',
    expected: '1',
    actual: '1',
  });
});

it('describes failures', () => {
  expect(
    compare({
      kind: 'different',
      input: '1',
      expected: { type: 'throw', message: 'RangeError: no' },
      actual: { type: 'timeout' },
    }),
  ).toMatchObject({ expected: 'Throws RangeError: no', actual: 'Never finishes' });
});

it('reports changed arguments', () => {
  const result = compare({
    kind: 'different',
    input: '[2, 1]',
    expected: returns('[1, 2]', '[[2, 1]]'),
    actual: returns('[1, 2]', '[[1, 2]]'),
  });
  expect(result.mutation).toEqual({ expected: '[2, 1]', actual: '[1, 2]' });
});

it('shortens huge values', () => {
  const { expected } = compare({ kind: 'same', input: '1', expected: returns('9'.repeat(5_000)) });
  expect(expected).toMatch(/^9{1000}… \(4000 more characters\)$/);
});
