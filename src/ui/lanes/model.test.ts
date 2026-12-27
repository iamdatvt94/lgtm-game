import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { marks, token, type Drawing } from '../../drawings';
import type { Outcome } from '../../engine/types';
import { timing } from './layout';
import { describeResult, lanesOf, type LanesResult } from './model';
import { SCENARIOS } from './preview/scenarios';

const returned = (value: string, args = '[1]'): Outcome => ({ type: 'return', value, args });
const different = (expected: Outcome, actual: Outcome): LanesResult => ({
  kind: 'different',
  input: '1',
  expected,
  actual,
});

describe('lanesOf', () => {
  it.each(Object.entries(SCENARIOS))('parts only when the results differ: %s', (_, scenario) => {
    const lanes = lanesOf(scenario.result, scenario.drawing);
    expect(lanes.at === null).toBe(scenario.result.kind === 'same');
  });

  it('finds the first item that differs, also past the end of the shorter list', () => {
    expect(lanesOf(different(returned('[1, 2, 3]'), returned('[1, 5, 3]'))).at).toBe(1);
    expect(lanesOf(different(returned('[1, 2]'), returned('[1, 2, 3]'))).at).toBe(2);
  });

  it('keeps a list of one item apart from the item', () => {
    expect(lanesOf(different(returned('[5]'), returned('5')))).toMatchObject({
      kind: 'text',
      old: { text: '[5]' },
      new: { text: '5' },
    });
  });

  it('prints the source when a drawing hides the difference', () => {
    const blind: Drawing = { output: () => token('same') };
    expect(lanesOf(different(returned('0'), returned('-0')), blind)).toMatchObject({
      at: 0,
      old: { text: '0' },
      new: { text: '-0' },
    });
  });

  it('compares marks by what they look like', () => {
    const words = { yes: 'yes', no: 'no', each: 'one' };
    const odd: Drawing = {
      output: (value) => ({
        ...marks([true], words)!,
        kind: 'marks',
        ...words,
        items: [{ on: true, text: String(value) }],
      }),
    };
    expect(lanesOf(different(returned('1'), returned('2')), odd).kind).toBe('text');
  });

  it('parts whatever a drawing returns', async () => {
    const kind = fc.constantFrom('marks', 'list', 'token', 'bars');
    const junk = fc.oneof(
      fc.anything(),
      fc.record({ kind, items: fc.anything(), text: fc.anything() }, { requiredKeys: ['kind'] }),
    );
    await fc.assert(
      fc.property(junk, junk, (...prints) => {
        const drawing: Drawing = { output: () => prints.shift() as never };
        expect(lanesOf(SCENARIOS['value-split']!.result, drawing).at).not.toBeNull();
      }),
    );
  });

  it('says which version changed its input', () => {
    const result = different(returned('2'), returned('2', '[9]'));
    expect(lanesOf(result)).toMatchObject({
      old: { lead: 'Input still ', text: '1' },
      new: { lead: 'Input now ', text: '9' },
    });
    expect(describeResult(result)).toBe(
      'Both versions returned 2, but the old code left its input as 1 and the new code changed its input to 9.',
    );
  });
});

describe('describeResult', () => {
  it.each([
    ['marks-split', /, different from request 4\.$/],
    ['value-match', /^Both versions returned 3150\.$/],
    ['value-split', /^The old code returned 9 and the new code returned 8\.$/],
    ['throws', /^The old code returned 2 and the new code threw i is not defined\.$/],
    ['timeout', /^The old code returned 2 and the new code never finished\.$/],
    ['both-throw', /^Both versions threw The list is empty\.$/],
    ['very-long', /1".* returned ….*2"\.$/],
  ])('%s', (name, sentence) => {
    const { result, drawing } = SCENARIOS[name]!;
    expect(describeResult(result, drawing)).toMatch(sentence);
  });
});

describe('timing', () => {
  it('prints at most 420 ms, then parts in 220 ms', () => {
    expect(timing(4, null)).toMatchObject({ end: 120 + 4 * 80 + 60 });
    expect(timing(60, null).end).toBeCloseTo(120 + 420 + 60);
    expect(timing(60, 59)).toMatchObject({ split: 540, end: 760 });
    expect(timing(1, 0)).toMatchObject({ split: 200, end: 420 });
  });

  it('keeps the pace of a match until the lanes part', () => {
    for (const [count, at] of [
      [4, 0],
      [12, 10],
      [60, 40],
    ] as const) {
      const [match, split] = [timing(count, null), timing(count, at)];
      for (let i = 0; i <= at; i++) expect(split.shows(i)).toBe(match.shows(i));
      expect(split.split).toBeCloseTo(match.shows(at) + match.shows(1) - match.shows(0));
    }
  });

  it('prints up to the difference, and the rest after the split', () => {
    const times = timing(10, 3);
    expect([0, 119, 120, 161, 162, 246, 9999].map(times.printed)).toEqual([0, 0, 1, 1, 2, 4, 4]);
    expect(times.shows(3)).toBeLessThan(times.split);
    expect(times.shows(4)).toBe(times.end);
  });
});
