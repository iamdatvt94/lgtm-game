import { expect, test } from 'vitest';
import type { Outcome } from '../../engine/types';
import { en } from '../languages/en';
import type { MatchKind } from './sandbox';
import { clueOf, costOf, spokenOf } from './words';

const yes: Outcome = { type: 'return', value: 'true', args: '[]' };
const spoken = (kind: MatchKind, outcome: Outcome = yes, left = 2) =>
  spokenOf(en.bench, kind, '$2,000', outcome, left);

test('says what a run cost, or why it was free', () => {
  expect(costOf(en.bench, 'missed', '$2,000')).toBe('No bug found, −$2,000.');
  expect(costOf(en.bench, 'tried', '$2,000')).toBe('You tried this before, so no charge.');
  expect(spoken('missed')).toBe(
    'The copies match. Both versions returned true. $2,000 charged. 2 tries left.',
  );
  expect(spoken('missed', yes, 0)).toBe(
    'The copies match. Both versions returned true. $2,000 charged.',
  );
  expect(spoken('example')).toBe(
    'The copies match. Both versions returned true. This is the example, so no charge.',
  );
});

test('says an error and an endless loop in words, and shortens long text for the ear', () => {
  const thrown: Outcome = { type: 'throw', message: 'Empty list' };
  expect(spoken('missed', thrown)).toContain('Both versions threw Empty list. $2,000');
  expect(spoken('missed', { type: 'timeout' })).toContain('Both versions never finished. $2,000');
  const long: Outcome = { ...yes, value: `"${'x'.repeat(500)}"` };
  expect(spoken('missed', long).length).toBeLessThan(220);
  expect(clueOf(en.bench, long)).toBe(`both returned ${long.value}`);
  expect(clueOf(en.bench, thrown)).toBe('both threw Empty list');
  expect(clueOf(en.bench, { type: 'timeout' })).toBe('both never finished');
});
